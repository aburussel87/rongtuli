import 'dart:typed_data';

import 'package:flutter/foundation.dart' show compute;

import '../data/json.dart';
import 'account_keys.dart';
import 'box.dart';
import 'bytes.dart';
import 'original.dart';
import 'written_key.dart';

/// A new owner, and looking without owning: crypto/PROTOCOL.md.

typedef OwnershipRecord = ({String event, String statement, String? signature, String? signerEd, String? acceptStatement, String? acceptSignature, String? acceptEd});
OwnershipRecord recordFrom(Json j) => (
  event: j['event'] as String,
  statement: j['statement'] as String,
  signature: j['signature'] as String?,
  signerEd: j['signerEd'] as String?,
  acceptStatement: j['acceptStatement'] as String?,
  acceptSignature: j['acceptSignature'] as String?,
  acceptEd: j['acceptEd'] as String?,
);

typedef Offer = ({String about, String sealed, String statement, String signature, String? signerEd});
Offer offerFrom(Json j) => (about: j['about'] as String, sealed: j['sealed'] as String, statement: j['statement'] as String, signature: j['signature'] as String, signerEd: j['signerEd'] as String?);

/// What both devices need to know of a transfer.
typedef TransferFacts = ({String originalId, String artworkId, String orderId, List<OwnershipRecord> records});

const _wrong = CantOpen('The history of this artwork doesn’t add up. Don’t accept it, and tell us.');
Future<bool> _signed(String? ed, String statement, String? signature) async => ed != null && signature != null && await verify(unb64(ed), statement.split('\n'), unb64(signature));
Future<String> _linkOf(String statement, String? signature) async => hex(await sha256(text('$statement\n${signature ?? ''}')));
String _forBuyer(String id, String userId) => 'tulio/1/transfer|$id|$userId';
String _forViewer(String id, String userId) => 'tulio/1/view|$id|$userId';
bool _same(List<String> lines, List<String?> expected) => lines.length == expected.length && [for (final (i, e) in expected.indexed) e == null || e == lines[i]].every((ok) => ok);

/// Checks every record against the one before it. Gives who owns it now and which file it is about.
Future<({String owner, String fileHash, String aboutHash, int number, String link})> checkHistory(String originalId, String artworkId, List<OwnershipRecord> records) async {
  if (records.isEmpty) throw _wrong;
  final first = records.first;
  final created = first.statement.split('\n');
  if (!_same(created, ['tulio/1/create', originalId, artworkId, null, null, null, null]) || !await _signed(first.signerEd, first.statement, first.signature)) throw _wrong;
  final (fileHash, aboutHash) = (created[4], created[6]);
  var owner = created[3];
  String? before;
  var link = await _linkOf(first.statement, first.signature);
  var number = 1;
  for (final r in records.skip(1)) {
    number++;
    final lines = r.statement.split('\n');
    if (lines.length < 6 || lines[4] != owner) throw _wrong;
    final (from, to) = (lines[4], lines[5]);
    if (r.event == 'TRANSFERRED') {
      if (!_same(lines, ['tulio/1/transfer', originalId, '$number', link, null, null, null, null, fileHash, null]) || !await _signed(r.signerEd, r.statement, r.signature)) throw _wrong;
      final accept = ['tulio/1/accept', originalId, '$number', await _linkOf(r.statement, r.signature), to, null];
      final accepted = r.acceptStatement;
      if (accepted == null || !_same(accepted.split('\n'), accept) || !await _signed(r.acceptEd, accepted, r.acceptSignature)) throw _wrong;
      before = from;
    } else {
      // Undone by Tulio after a refund: unsigned, and only ever back to the one who sold it.
      if (!_same(lines, ['tulio/1/return', originalId, '$number', link, null, null, null]) || to != before) throw _wrong;
      before = null;
    }
    owner = to;
    link = await _linkOf(r.statement, r.signature);
  }
  return (owner: owner, fileHash: fileHash, aboutHash: aboutHash, number: number, link: link);
}

/// On the seller's device: seals the file key for the buyer and signs it over.
Future<Json> handOver(AccountKeys seller, TransferFacts t, Uint8List fileKey, {required String buyerId, required String buyerX}) async {
  final now = await checkHistory(t.originalId, t.artworkId, t.records);
  if (now.owner != seller.userId) throw const CantOpen('You don’t own this artwork any more');
  final sealed = await seal(unb64(buyerX), fileKey, _forBuyer(t.originalId, buyerId));
  final lines = ['tulio/1/transfer', t.originalId, '${now.number + 1}', now.link, seller.userId, buyerId, buyerX, t.orderId, now.fileHash, hex(await sha256(sealed))];
  return {'toX': buyerX, 'sealed': b64(sealed), 'signature': await seller.sign(lines)};
}

/// On the buyer's device: checks the offer, and opens the file it is about.
Future<({Uint8List fileKey, FileFacts facts, Uint8List bytes})> openOffer(AccountKeys buyer, TransferFacts t, Offer offer, Uint8List locked) async {
  final now = await checkHistory(t.originalId, t.artworkId, t.records);
  final sealed = unb64(offer.sealed);
  final expected = ['tulio/1/transfer', t.originalId, '${now.number + 1}', now.link, now.owner, buyer.userId, b64(buyer.publicX), t.orderId, now.fileHash, hex(await sha256(sealed))];
  if (!_same(offer.statement.split('\n'), expected) || !await _signed(offer.signerEd, offer.statement, offer.signature)) throw _wrong;
  if (await compute(_hash, locked) != now.fileHash || hex(await sha256(unb64(offer.about))) != now.aboutHash) {
    throw const CantOpen('This is not the file the artist locked. Don’t accept it, and tell us.');
  }
  final fileKey = await unseal(buyer.x, sealed, _forBuyer(t.originalId, buyer.userId));
  final opened = await openOriginal(fileKey, LockedOriginal(id: t.originalId, lock: '', about: offer.about, envelope: ''), locked);
  return (fileKey: fileKey, facts: opened.facts, bytes: opened.bytes);
}

Future<String> _hash(Uint8List bytes) async => hex(await sha256(bytes));

/// The new owner's own key. With it the seller's stops working. `artworkKey` is what they write down.
Future<({String artworkKey, Json accept})> takeOver(AccountKeys buyer, TransferFacts t, Offer offer, Uint8List fileKey) async {
  final (id, artworkKey) = (t.originalId, newWrittenKey());
  final now = await checkHistory(id, t.artworkId, t.records);
  final proofHash = hex(await sha256(await proofOf(artworkKey, id)));
  return (
    artworkKey: await writeKey(KeyKind.artwork, artworkKey),
    accept: {
      'lock': b64(await box(await hkdf(artworkKey, text(id), 'tulio/1/lock'), fileKey, 'tulio/1/lock|$id')),
      'envelope': await sealForOwner(artworkKey, id, buyer),
      'proofHash': proofHash,
      'signature': await buyer.sign(['tulio/1/accept', id, '${now.number + 1}', await _linkOf(offer.statement, offer.signature), buyer.userId, proofHash]),
    },
  );
}

Future<String> sealForViewer(Uint8List fileKey, String id, {required String viewerId, required String viewerX}) async => b64(await seal(unb64(viewerX), fileKey, _forViewer(id, viewerId)));
Future<({FileFacts facts, Uint8List bytes})> openShared(AccountKeys viewer, {required String id, required String about, required String sealed, required Uint8List locked}) async =>
    openOriginal(await unseal(viewer.x, unb64(sealed), _forViewer(id, viewer.userId)), LockedOriginal(id: id, lock: '', about: about, envelope: ''), locked);
