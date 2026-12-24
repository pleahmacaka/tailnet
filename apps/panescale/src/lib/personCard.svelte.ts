import type { ControlPlaneKind } from "@tailnet/core"
import type { Person } from "./tailnet/people.ts"

/** Whose card is open. The layout shows it, so any page can ask for one. */
class PersonCard {
  shown = $state<{ kind: ControlPlaneKind; person: Person } | null>(null)

  readonly open = (kind: ControlPlaneKind, person: Person) => {
    this.shown = { kind, person }
  }

  readonly close = () => {
    this.shown = null
  }
}

export const personCard = new PersonCard()
