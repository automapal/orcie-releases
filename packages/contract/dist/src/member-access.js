// Member access (D78): other people use the owner's Orcie through its public address. Shapes only; the rules are in
// docs/design and GAPS. Hand-written like cloud-disconnect.ts.
//
// Who is who: a stranger who signs in with Google on the public address becomes a `pending` member. A pending, denied or
// not-yet-enrolled session is a member session with no grants: same Host, Origin and CSRF rules as any member, never an owner
// cookie, and no body names the owner (no name, email or instance details).
export {};
