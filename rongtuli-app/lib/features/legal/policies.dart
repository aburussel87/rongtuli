import 'commissions.dart';
import 'policy.dart';
import 'protect.dart';
import 'refunds.dart';
import 'rules.dart';
import 'selling.dart';

/// The policy pages by their address, in the order they are listed. The website shows the same texts, from
/// `frontend/src/lib/legal`: change both.
const policies = <String, Policy>{
  'terms': terms,
  'licensing': licensing,
  'protect': protect,
  'selling': selling,
  'commissions': commissions,
  'refunds': refunds,
  'ai': noAi,
  'community': community,
  'copyright': copyright,
  'privacy': privacy,
};
