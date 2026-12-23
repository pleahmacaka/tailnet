export interface PolicyTemplate {
  title: string
  summary: string
  policy: string
}

const HEADER = `{
  // Groups name a set of people, so rules do not have to list them.
  "groups": {
    // "group:admin": ["alice@"],
  },

  // Who may put a tag on a machine. A tagged machine belongs to nobody.
  "tagOwners": {
    // "tag:server": ["group:admin"],
  },
`

/** Starting points for a tailnet that has no policy yet. */
export const TEMPLATES: PolicyTemplate[] = [
  {
    title: "Everything open",
    summary:
      "Every machine reaches every other one. This is what happens without a policy, so nothing changes until you edit it.",
    policy: `${HEADER}
  // Whatever no rule accepts is blocked.
  "acls": [
    { "action": "accept", "src": ["*"], "dst": ["*:*"] },
  ],
}
`
  },
  {
    title: "Own machines only",
    summary:
      "People reach their own machines and nothing else. Tagged machines are cut off until you add a rule for them.",
    policy: `${HEADER}
  // Whatever no rule accepts is blocked.
  "acls": [
    { "action": "accept", "src": ["autogroup:member"], "dst": ["autogroup:self:*"] },
  ],
}
`
  }
]
