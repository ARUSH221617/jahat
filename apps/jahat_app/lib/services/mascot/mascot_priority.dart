/// Canonical states of the Jahat Mascot (§4.3) with priority rank.
enum MascotState {
  evolving(1, false, false),
  defeated(2, false, false),
  celebrating(3, true, true), // queueable
  hurt(4, false, false),
  worried(5, false, false),
  excited(6, false, false),
  happy(7, false, false),
  greeting(8, false, false),
  thinking(9, false, true), // loops during resolution
  idleTired(10, false, true),
  sleeping(10, false, true),
  idle(11, false, true);

  /// Priority level where lower number = higher priority.
  final int priority;
  final bool isQueueable;
  final bool isLooping;

  const MascotState(this.priority, this.isQueueable, this.isLooping);

  bool hasHigherPriorityThan(MascotState other) => priority < other.priority;
}

enum MascotDockPosition {
  dockCorner,
  dockFull,
  dockArena,
  dockHidden,
}
