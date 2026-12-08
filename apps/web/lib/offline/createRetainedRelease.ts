export default function createRetainedRelease<Contents>(
  databaseName: string,
  storeName: string,
  decode: (value: unknown) => Contents | undefined,
) {
  function access<Result>(
    mode: IDBTransactionMode,
    command: (store: IDBObjectStore) => IDBRequest<Result>,
  ): Promise<Result> {
    return new Promise((resolve, reject) => {
      const opening = indexedDB.open(databaseName, 1)
      let blocked = false
      opening.onblocked = () => {
        blocked = true
        reject(new Error("Retained release storage is blocked."))
      }
      opening.onerror = () => reject(opening.error)
      opening.onupgradeneeded = () => {
        if (blocked) opening.transaction?.abort()
        else opening.result.createObjectStore(storeName)
      }
      opening.onsuccess = () => {
        const database = opening.result
        if (blocked) {
          database.close()
          return
        }
        database.onversionchange = () => database.close()
        let transaction: IDBTransaction | undefined
        try {
          transaction = database.transaction(storeName, mode)
          const result = command(transaction.objectStore(storeName))
          transaction.oncomplete = () => {
            database.close()
            resolve(result.result)
          }
          transaction.onabort = () => {
            database.close()
            reject(
              transaction?.error ??
                new Error("Retained release storage was interrupted."),
            )
          }
        } catch (error) {
          transaction?.abort()
          database.close()
          reject(error)
        }
      }
    })
  }

  return {
    async read(key: string) {
      return decode(
        await access<unknown>("readonly", (store) => store.get(key)),
      )
    },
    async write(key: string, contents: Contents) {
      await access("readwrite", (store) => {
        store.clear()
        return store.put(contents, key)
      })
    },
    async remove(key: string) {
      await access("readwrite", (store) => store.delete(key))
    },
  }
}
