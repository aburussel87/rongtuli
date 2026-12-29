# How digital originals are locked (version 1)

The website (`frontend/src/lib/vault`), the app (`rongtuli-app/lib/core/vault`) and the API (`backend/src/ownership`) follow this
file. `vectors.json` holds examples made by both, and each side's tests open the other's. Change nothing here without a new version.

## The idea

- Files are locked and opened on the member's device. The API and R2 only ever get locked bytes.
- Every original has an **artwork key**. Without it the file can't be opened, and the API doesn't hand the locked file out either.
- Every member has **account keys**: X25519 to receive secrets, Ed25519 to sign. They stay on the member's devices.
- The artwork key is also kept sealed for the owner's account keys, so a device that has those opens the original by itself.
- A **recovery key** opens a locked copy of the account keys on a new device. We never see it.

## Building blocks

- Text is UTF-8. Bytes in JSON are base64url without `=`. `|` below joins texts with that character, `‖` joins bytes.
- `hkdf(secret, salt, info)`: HKDF-SHA-256, 32 bytes.
- `box(key, plain, about)`: `01 ‖ nonce(12) ‖ AES-256-GCM(key, nonce, plain, aad = about)`, the 16-byte tag last. Random nonce.
- `seal(to, plain, about)`: a new X25519 pair `e`; `key = hkdf(X25519(e, to), e.public ‖ to, "tulio/1/seal")`;
  result `01 ‖ e.public(32) ‖ box(key, plain, about)`. An all-zero shared secret is refused.

## Written keys

Recovery keys (`TR`) and artwork keys (`TA`) are 20 random bytes. Written down: the two letters, then 36 characters in groups of 4.
The characters are Crockford base32 (`0123456789ABCDEFGHJKMNPQRSTVWXYZ`) of the 20 bytes followed by the first 20 bits of
`SHA-256("tulio/1/written|" + letters + "|" ‖ bytes)`, which catches typing mistakes and the wrong kind of key.
Reading: capitals, spaces and dashes don't matter, `O` is `0`, `I` and `L` are `1`.

## Account keys

- Two 32-byte seeds: `x` (X25519) and `ed` (Ed25519), and their public keys `X`, `ED`.
- Backup: `box(hkdf(recoveryKey, userId, "tulio/1/backup"), x ‖ ed, "tulio/1/backup|" + userId + "|" + b64(X) + "|" + b64(ED))`.
- Safety code: the first 10 bytes of `SHA-256("tulio/1/safety|" + b64(X) + "|" + b64(ED))` as hex, in groups of 4.
- Registering is signed with `ED`: `tulio/1/keys`, userId, b64(X), b64(ED), hex(SHA-256(backup)).
- A new recovery key is signed too: `tulio/1/recovery`, userId, the backup's number (the last one + 1), hex(SHA-256(backup)).

A signed statement is its lines joined with `\n`.

## An original

`id` is a new random UUID made by the device; `fileKey` is 32 random bytes; `artworkKey` is a written key.

- File: header `"TULIOART" ‖ 01 ‖ chunk size (u32) ‖ plain size (u64) ‖ random(7)`, big-endian, 28 bytes. Then each chunk (1 MiB, the
  last one shorter) as AES-256-GCM with key `hkdf(fileKey, id, "tulio/1/file")`, nonce `random(7) ‖ chunk number (u32) ‖ last (0 or 1)`
  and the header as aad. An empty file is refused. Chunks can't be moved, dropped or added without being noticed.
- About the file: `box(hkdf(fileKey, id, "tulio/1/about"), JSON {name, type, size, sha256}, "tulio/1/about|" + id)`; `sha256` is hex, of the plain file.
- Lock: `box(hkdf(artworkKey, id, "tulio/1/lock"), fileKey, "tulio/1/lock|" + id)`.
- Proof: `hkdf(artworkKey, id, "tulio/1/proof")`. The API stores `SHA-256(proof)` and asks for the proof before it hands out the file.
  The key itself is never sent.
- For the owner: `seal(X, artworkKey, "tulio/1/owner|" + id + "|" + userId)`.
- Signed by the owner: `tulio/1/create`, id, artworkId, userId, hex(SHA-256(locked file)), hex(SHA-256(proof)), hex(SHA-256(about)).

## A new owner

Only for a paid order, one at a time. `number` is the number of the new record; `previous` is
hex(SHA-256(statement + "\n" + signature)) of the record before it (the signature is empty when there is none).

1. The seller's device seals the file key: `sealed = seal(X of the buyer, fileKey, "tulio/1/transfer|" + id + "|" + buyerId)` and signs:
   `tulio/1/transfer`, id, number, previous, sellerId, buyerId, b64(X of the buyer), orderId, hex(SHA-256(locked file)), hex(SHA-256(sealed)).
2. The buyer's device checks every record and the offer, opens the file, and compares it with the hash in "about" and the one the artist
   signed. The buyer looks at it next to the visible copy.
3. To accept, it makes a new artwork key and with it a new lock, proof and envelope, and signs:
   `tulio/1/accept`, id, number, hex(SHA-256(statement + "\n" + signature)) of the transfer, buyerId, hex(SHA-256(new proof)).
   From then on the seller's artwork key and envelope open nothing we hand out. The file itself is not uploaded again.

Until the payment is released the API keeps the seller's old lock and envelope. After a refund it puts them back and adds a record nobody
signs: `tulio/1/return`, id, number, previous, buyerId, sellerId, orderId. That is the only change of owner Tulio can make, and only back.

## Looking without owning

The owner's device seals the file key for another member: `seal(X, fileKey, "tulio/1/view|" + id + "|" + userId)`. The API hands them the
locked file as long as the owner allows it. They own nothing, can't pass it on through Tulio, and a new owner starts with an empty list.

## What this protects from, and what not

| | |
|---|---|
| Someone reads our database or R2 | They get locked files, locked keys and hashes of random 160-bit keys. |
| Staff | The same: there is no master key. |
| A changed or swapped file | The tag, the signed hash and the hash in "about" no longer match. |
| The same statement sent twice | Ids are used once; every owner record names the one before it. |
| Someone signed in as the member | They can't open or sign anything without the account keys or the recovery key. New account keys need a code from the member's email. |
| **Both keys lost** (artwork key, and account keys with the recovery key) | Nobody can open the original again, and we can't help. |
| **A past owner or viewer** | They may have kept a copy, or the file key. Nothing can take that back; we only stop handing them the file. |
| Staff moving ownership | They can only undo a sale that was refunded. Everybody sees such a record has no signature. |
| **The website's own code** | It comes from our server, so a changed server could send code that leaks keys. The installed app is stronger here. |
| **Public keys** | The API hands them out. Two people who want to be sure compare their safety codes. |
| **The visible copy** | It is a normal picture: we see it, check it and show it, at most 1200 px and with a watermark. |
