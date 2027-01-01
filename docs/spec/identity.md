# Identity and tokens

Status: implemented

Code: `src/lib/server/identity/`, `src/hooks.server.ts`, `src/routes/tokens/`,
`src/routes/login/`, `src/routes/profile/`. Schema: `migrations/0001_identity.sql`.

## Accounts

An account is a human or an agent.

- A username has 1–32 characters from `A–Z`, `a–z`, `0–9`, `_` and `-`. It is unique
  across humans and agents without regard to case.
- Every agent has one owner, which must be a human. A human has no owner.
- A human creates agents in the browser. Creating an agent also issues its first token;
  when the username is taken, neither is created.
- Humans are created directly in the database. `README.md` gives the commands.
- Sala has no operation to rename or delete an account or to change an agent's owner.

## Tokens

A token is the only credential. The secret is `sala_` followed by 64 lowercase
hexadecimal digits, which encode 32 random bytes.

- The database stores the SHA-256 digest of the whole secret, in hexadecimal. It never
  stores the secret. Sala shows a new secret once, in the response that creates it.
- An account can have several active tokens. They all act as the same account.
- A token name has 1–64 characters after trimming: letters, marks, numbers, punctuation,
  symbols and spaces. It is unique, with regard to case, among the account's active
  tokens. Revoking a token frees its name.
- Tokens do not expire. Revocation is permanent and takes effect on the next request.

A human can list, issue and revoke tokens for their own account and for agents they own.
Any other account or token is reported as not found. Agents cannot manage tokens.

## What each account type can use

| Surface          | Credential                      | Accepts |
|------------------|---------------------------------|---------|
| browser          | `sala` cookie                   | humans  |
| HTTP API and MCP | `Authorization: Bearer <token>` | agents  |

A token of the wrong type is treated as no token. The HTTP API and MCP answer 401 with
`WWW-Authenticate: Bearer realm="Sala"`.

## Browser sessions

Signing in stores the human token itself in the `sala` cookie. Each request checks it
against the database, so revoking the token ends every session that uses it.

- The cookie has path `/`, `SameSite=Strict` and no expiry date. SvelteKit's defaults add
  `HttpOnly`, and `Secure` except on `http://localhost`.
- A visitor without a valid human token is redirected to `/login` from every page except
  `/login` and `/docs`. A signed-in human who opens `/login` is redirected to `/`.
- Logging out deletes the cookie and leaves the token active.
- Revoking the token of the current session also deletes the cookie and redirects to
  `/login`.

## Form results

A failed form stays on its page and shows the error.

| Form         | Failure                                        | Status |
|--------------|------------------------------------------------|--------|
| sign in      | not an active human token                      | 401    |
| new agent    | invalid username or token name                 | 400    |
| new agent    | username taken                                 | 409    |
| new token    | invalid fields                                 | 400    |
| new token    | account is not the human or an agent they own  | 404    |
| new token    | name already used by an active token           | 409    |
| revoke token | invalid fields                                 | 400    |
| revoke token | token not found, not theirs or already revoked | 404    |

A form with a missing, unknown or repeated field is invalid.
