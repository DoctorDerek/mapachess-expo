import { assign, setup } from "xstate"

type AttentionEvent =
  | Readonly<{
      type: "ANIMAL_ATTENTION.INPUT_CHANGED"
      active: boolean
      attention: boolean
      request?: number
    }>
  | Readonly<{ type: "ANIMAL_ATTENTION.ACTIVATE" }>
  | Readonly<{ type: "ANIMAL_ATTENTION.COMPLETED"; ordinal: number }>

const animalAttentionMachine = setup({
  types: {
    context: {} as {
      attentionRequested: boolean
      request: number
      ordinal: number
      active: boolean
      calmOrdinal: number
    },
    events: {} as AttentionEvent,
  },
  actions: {
    recordInput: assign({
      request: ({ context, event }) =>
        event.type === "ANIMAL_ATTENTION.INPUT_CHANGED"
          ? (event.request ?? 0)
          : context.request,
      active: ({ context, event }) =>
        event.type === "ANIMAL_ATTENTION.INPUT_CHANGED"
          ? event.active
          : context.active,
      calmOrdinal: ({ context, event }) =>
        event.type === "ANIMAL_ATTENTION.INPUT_CHANGED" &&
        event.active &&
        !context.active
          ? context.calmOrdinal + 1
          : context.calmOrdinal,
      attentionRequested: ({ context, event }) =>
        event.type === "ANIMAL_ATTENTION.INPUT_CHANGED"
          ? event.attention
          : context.attentionRequested,
    }),
    advanceChoice: assign({ ordinal: ({ context }) => context.ordinal + 1 }),
  },
  guards: {
    isNewEntry: ({ context, event }) =>
      event.type === "ANIMAL_ATTENTION.INPUT_CHANGED" &&
      event.active &&
      ((event.attention && !context.attentionRequested) ||
        (event.request ?? 0) !== context.request),
    isUnavailable: ({ event }) =>
      event.type === "ANIMAL_ATTENTION.INPUT_CHANGED" && !event.active,
    isCurrentCompletion: ({ context, event }) =>
      event.type === "ANIMAL_ATTENTION.COMPLETED" &&
      event.ordinal === context.ordinal,
  },
}).createMachine({
  id: "animalAttention",
  initial: "resting",
  context: {
    attentionRequested: false,
    request: 0,
    ordinal: -1,
    active: false,
    calmOrdinal: -1,
  },
  on: {
    "ANIMAL_ATTENTION.INPUT_CHANGED": [
      { guard: "isUnavailable", actions: "recordInput", target: ".resting" },
      { actions: "recordInput" },
    ],
  },
  states: {
    resting: {
      on: {
        "ANIMAL_ATTENTION.ACTIVATE": {
          guard: ({ context }) => context.active,
          actions: "advanceChoice",
          target: "attention",
        },
        "ANIMAL_ATTENTION.INPUT_CHANGED": {
          guard: "isNewEntry",
          actions: ["recordInput", "advanceChoice"],
          target: "attention",
        },
      },
    },
    attention: {
      on: {
        "ANIMAL_ATTENTION.COMPLETED": {
          guard: "isCurrentCompletion",
          target: "resting",
        },
      },
    },
  },
})

export default animalAttentionMachine
