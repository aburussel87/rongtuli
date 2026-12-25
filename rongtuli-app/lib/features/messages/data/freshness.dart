/// For lists that also change live. A page asked for before a live change and answered after it is already
/// out of date: showing it would undo the change. Then it is asked for again.
class Freshness {
  int _changes = 0, _turn = 0;

  /// Something changed live.
  void changed() => _changes++;

  /// Null when a newer load has started meanwhile: that one is shown instead.
  Future<T?> load<T extends Object>(Future<T> Function() get) async {
    final turn = ++_turn;
    for (var tries = 1; ; tries++) {
      final before = _changes;
      final answer = await get();
      if (turn != _turn) return null;
      if (before == _changes || tries == 3) return answer;
    }
  }
}
