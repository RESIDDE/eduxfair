import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/constants/app_chrome.dart';
import '../../../core/constants/app_constants.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/utils/formatters.dart';
import '../../../core/widgets/chrome_button.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/surface.dart';
import '../../auth/providers/auth_provider.dart';
import '../../meet/models/space.dart';
import '../../meet/providers/spaces_provider.dart';
import '../providers/institution_provider.dart';

/// Live sessions, from the institution's side.
///
/// Media runs on LiveKit; the schedule, the waiting room and the in-room chat
/// run on Postgres and Supabase Realtime. The split is deliberate: LiveKit
/// carries what is transient, and anything a student might later dispute — what
/// was said in the chat, who was removed and why — lives in a table.
class OrgSpacesScreen extends StatefulWidget {
  const OrgSpacesScreen({super.key});

  @override
  State<OrgSpacesScreen> createState() => _OrgSpacesScreenState();
}

class _OrgSpacesScreenState extends State<OrgSpacesScreen> {
  String? _institutionId;

  /// Held so [dispose] can close the channel: by then the element is
  /// deactivated and `context.read` on it throws.
  SpacesProvider? _spaces;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _spaces = context.read<SpacesProvider>();
    final id = context.watch<InstitutionProvider>().institution?.id;
    if (id != null && id != _institutionId) {
      _institutionId = id;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        final spaces = context.read<SpacesProvider>();
        spaces.load(institutionId: id);
        spaces.subscribe(institutionId: id);
      });
    }
  }

  @override
  void dispose() {
    _spaces?.unsubscribe();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final spaces = context.watch<SpacesProvider>();
    final institution = context.watch<InstitutionProvider>().institution;
    final colors = Theme.of(context).extension<AppThemeColors>()!;
    final upcomingList = [...spaces.live, ...spaces.upcoming];
    final historyList = spaces.past;

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Spaces'),
          // Scheduling lives in the top-right, like writing a post: a floating
          // button would sit on the tab bar.
          actions: [
            if (institution != null)
              Padding(
                padding: const EdgeInsets.only(right: 12),
                child: ChromeButton.icon(
                  icon: Icons.add_rounded,
                  tooltip: 'Schedule a Space',
                  onTap: () => _schedule(context, institution.id),
                ),
              ),
          ],
          // Styled by tabBarTheme, like every other tab strip in the app.
          bottom: TabBar(
            tabs: [
              Tab(
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // Flexible: at the largest text sizes the label is wider
                    // than half the screen, and it ran into "Past".
                    const Flexible(
                      child: Text(
                        'Live & upcoming',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    // A dot, not a badge: "something is on air" is the whole
                    // message, and a red pill shouting LIVE says it louder
                    // than it needs to.
                    if (spaces.live.isNotEmpty) ...[
                      const SizedBox(width: 6),
                      Container(
                        width: 7,
                        height: 7,
                        decoration: BoxDecoration(
                          color: colors.error,
                          shape: BoxShape.circle,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const Tab(text: 'Past'),
            ],
          ),
        ),
        body: Column(
          children: [
            if (spaces.error != null)
              Container(
                width: double.infinity,
                color: colors.errorLight,
                padding: const EdgeInsets.all(14),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        spaces.error!,
                        style: Theme.of(context).textTheme.bodySmall
                            ?.copyWith(color: colors.error),
                      ),
                    ),
                    IconButton(
                      onPressed: spaces.clearError,
                      icon: const Icon(Icons.close_rounded, size: 18),
                      color: colors.error,
                    ),
                  ],
                ),
              ),
            Expanded(
              child: spaces.loading && spaces.spaces.isEmpty
                  ? const Center(child: CircularProgressIndicator())
                  : TabBarView(
                      children: [
                        // Tab 1: Live & Upcoming
                        RefreshIndicator(
                          onRefresh: () =>
                              spaces.load(institutionId: _institutionId),
                          child: upcomingList.isEmpty
                              ? ListView(
                                  key: const PageStorageKey(
                                    'org_spaces_upcoming_empty',
                                  ),
                                  physics:
                                      const AlwaysScrollableScrollPhysics(),
                                  padding: EdgeInsets.fromLTRB(
                                    20,
                                    60,
                                    20,
                                    AppChrome.navClearance(context),
                                  ),
                                  children: const [
                                    EmptyState(
                                      icon: Icons.podcasts_outlined,
                                      title: 'No upcoming sessions',
                                      message:
                                          'Schedule an admissions hour, scholarship Q&A '
                                          'or open day. Students will see it on their '
                                          'Spaces tab and drop in.',
                                    ),
                                  ],
                                )
                              : ListView.builder(
                                  key: const PageStorageKey(
                                    'org_spaces_upcoming_list',
                                  ),
                                  physics:
                                      const AlwaysScrollableScrollPhysics(),
                                  padding: EdgeInsets.fromLTRB(
                                    16,
                                    12,
                                    16,
                                    AppChrome.navClearance(context),
                                  ),
                                  itemCount: upcomingList.length,
                                  itemBuilder: (context, index) =>
                                      _OrgSpaceCard(space: upcomingList[index]),
                                ),
                        ),

                        // Tab 2: History
                        RefreshIndicator(
                          onRefresh: () =>
                              spaces.load(institutionId: _institutionId),
                          child: historyList.isEmpty
                              ? ListView(
                                  key: const PageStorageKey(
                                    'org_spaces_history_empty',
                                  ),
                                  physics:
                                      const AlwaysScrollableScrollPhysics(),
                                  padding: EdgeInsets.fromLTRB(
                                    20,
                                    60,
                                    20,
                                    AppChrome.navClearance(context),
                                  ),
                                  children: const [
                                    EmptyState(
                                      icon: Icons.history_rounded,
                                      title: 'No past Spaces',
                                      message:
                                          'Ended live sessions and attendance '
                                          'statistics will appear here.',
                                    ),
                                  ],
                                )
                              : ListView.builder(
                                  key: const PageStorageKey(
                                    'org_spaces_history_list',
                                  ),
                                  physics:
                                      const AlwaysScrollableScrollPhysics(),
                                  padding: EdgeInsets.fromLTRB(
                                    16,
                                    12,
                                    16,
                                    AppChrome.navClearance(context),
                                  ),
                                  itemCount: historyList.length,
                                  itemBuilder: (context, index) =>
                                      _OrgSpaceCard(space: historyList[index]),
                                ),
                        ),
                      ],
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _schedule(BuildContext context, String institutionId) async {
    final hostId = context.read<AuthProvider>().user?.id;
    final verified =
        context.read<InstitutionProvider>().institution?.isVerified ?? false;
    if (hostId == null) return;

    // A page with a back arrow, like the other "add" forms: a sheet gave no
    // visible way to change your mind.
    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (_) => _ScheduleSpaceSheet(
          institutionId: institutionId,
          hostProfileId: hostId,
          isVerified: verified,
        ),
      ),
    );
  }
}

/// A form-section label.
///
/// NOT textTheme.labelLarge: that is `onAccent`, a filled button's text colour,
/// which is white on the light theme and therefore invisible on a sheet.
TextStyle? _fieldLabel(BuildContext context) {
  final colors = Theme.of(context).extension<AppThemeColors>()!;
  return Theme.of(context).textTheme.titleSmall
      ?.copyWith(fontWeight: FontWeight.w600, color: colors.textPrimary);
}

/// One Space, from the institution's side.
///
/// Read left to right: WHEN (the date tile), WHAT (kind and title), WHERE IT
/// STANDS (the pill), then the one thing to do about it. The tile and pill
/// carry the state so the buttons do not have to explain it.
class _OrgSpaceCard extends StatelessWidget {
  final Space space;
  const _OrgSpaceCard({required this.space});

  static const _buttonShape =
      RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(14)));

  /// The main action. Fills the row, so it is never the one that gets squeezed.
  static final _primary = FilledButton.styleFrom(
    minimumSize: const Size(0, 48),
    shape: _buttonShape,
    padding: const EdgeInsets.symmetric(horizontal: 16),
  );

  /// The secondary action: tinted, not outlined. The theme's outlined button
  /// has no horizontal padding, which is what pushed "End session" through
  /// its own border.
  static ButtonStyle _quiet(Color foreground, Color background) =>
      FilledButton.styleFrom(
        foregroundColor: foreground,
        backgroundColor: background,
        minimumSize: const Size(0, 48),
        shape: _buttonShape,
        padding: const EdgeInsets.symmetric(horizontal: 18),
        elevation: 0,
      );

  void _openRoom(BuildContext context) =>
      context.push('${AppConstants.routeCall}/space/${space.id}');

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    final text = Theme.of(context).textTheme;
    final spaces = context.read<SpacesProvider>();
    final description = space.description?.trim() ?? '';

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: SurfaceCard(
        padding: const EdgeInsets.all(16),
        // The one card in the list with a red edge is the one on air.
        borderColor: space.isLive ? colors.error.withValues(alpha: 0.45) : null,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _DateTile(space: space),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              space.kindLabel.toUpperCase(),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: text.labelSmall?.copyWith(
                                color: colors.textSecondary,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 0.8,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          _StatusPill(space: space),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        space.title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: text.titleMedium?.copyWith(
                          color: colors.textPrimary,
                          fontWeight: FontWeight.w700,
                          height: 1.25,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (description.isNotEmpty) ...[
              const SizedBox(height: 12),
              Text(
                description,
                maxLines: 3,
                overflow: TextOverflow.ellipsis,
                style: text.bodyMedium?.copyWith(
                  color: colors.textSecondary,
                  height: 1.4,
                ),
              ),
            ],
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                if (space.isLive && space.startedAt != null)
                  _MetaChip(
                    icon: Icons.sensors_rounded,
                    label: _startedAgo(space.startedAt!),
                  )
                else
                  _MetaChip(
                    icon: Icons.schedule_rounded,
                    label: _dayAndTime(space.scheduledFor),
                  ),
                _MetaChip(
                  icon: Icons.timelapse_rounded,
                  label: '${space.durationMin} min',
                ),
                if (space.requiresAdmission)
                  const _MetaChip(
                    icon: Icons.meeting_room_outlined,
                    label: 'Waiting room',
                  ),
              ],
            ),
            if (space.isLive) ...[
              const SizedBox(height: 16),
              _Actions(
                primary: FilledButton.icon(
                  style: _primary,
                  onPressed: () => _openRoom(context),
                  icon: const Icon(Icons.videocam_rounded, size: 18),
                  label: const Text('Join room'),
                ),
                secondary: Tooltip(
                  message: 'End the session for everyone',
                  child: FilledButton.icon(
                    style: _quiet(
                      colors.error,
                      colors.error.withValues(alpha: 0.12),
                    ),
                    onPressed: spaces.busy
                        ? null
                        : () => _confirmEnd(context, space),
                    icon: const Icon(Icons.call_end_rounded, size: 18),
                    label: const Text('End'),
                  ),
                ),
              ),
            ] else if (space.isScheduled) ...[
              const SizedBox(height: 16),
              _Actions(
                primary: FilledButton.icon(
                  style: _primary,
                  onPressed: spaces.busy
                      ? null
                      : () async {
                          final ok = await spaces.goLive(space);
                          if (ok && context.mounted) _openRoom(context);
                        },
                  icon: const Icon(Icons.podcasts_rounded, size: 18),
                  label: const Text('Go live'),
                ),
                secondary: FilledButton(
                  style: _quiet(colors.textPrimary, colors.surfaceVariant),
                  onPressed: spaces.busy
                      ? null
                      : () => _confirmCancel(context, space),
                  child: const Text('Cancel'),
                ),
              ),
            ],
            if (space.isOver) ...[
              _Attendance(spaceId: space.id),
              const SizedBox(height: 4),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton.icon(
                  style: TextButton.styleFrom(
                    foregroundColor: colors.error,
                    visualDensity: VisualDensity.compact,
                  ),
                  onPressed: spaces.busy
                      ? null
                      : () => _confirmDelete(context, space),
                  icon: const Icon(Icons.delete_outline_rounded, size: 18),
                  label: const Text('Delete'),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Future<void> _confirmEnd(BuildContext context, Space space) async {
    final colors = Theme.of(context).extension<AppThemeColors>()!;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('End live session?'),
        content: const Text(
          'This will end the live session for all participants and move it to your Spaces History.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Keep live'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: colors.error),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('End session'),
          ),
        ],
      ),
    );

    if (confirmed == true && context.mounted) {
      final spaces = context.read<SpacesProvider>();
      final ok = await spaces.end(space);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              ok
                  ? 'Session ended and moved to History.'
                  : 'Failed to end session.',
            ),
          ),
        );
      }
    }
  }

  Future<void> _confirmCancel(BuildContext context, Space space) async {
    final colors = Theme.of(context).extension<AppThemeColors>()!;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Cancel scheduled space?'),
        content: const Text(
          'Are you sure you want to cancel this scheduled space? Prospective students will no longer see it.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Keep'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: colors.error),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Cancel session'),
          ),
        ],
      ),
    );

    if (confirmed == true && context.mounted) {
      final spaces = context.read<SpacesProvider>();
      final ok = await spaces.cancel(space);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              ok ? 'Session cancelled.' : 'Failed to cancel session.',
            ),
          ),
        );
      }
    }
  }

  Future<void> _confirmDelete(BuildContext context, Space space) async {
    final colors = Theme.of(context).extension<AppThemeColors>()!;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete space?'),
        content: Text(
          'Are you sure you want to delete "${space.title}"? This will permanently remove it and its attendance history.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: colors.error),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );

    if (confirmed == true && context.mounted) {
      final spaces = context.read<SpacesProvider>();
      final ok = await spaces.deleteSpace(space);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              ok ? 'Space deleted from history.' : 'Failed to delete space.',
            ),
          ),
        );
      }
    }
  }
}

const _monthNames = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/// `Sun · 5:26pm` — the date itself is already on the tile beside it.
String _dayAndTime(DateTime when) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  final hour = when.hour % 12 == 0 ? 12 : when.hour % 12;
  final minute = when.minute.toString().padLeft(2, '0');
  final period = when.hour < 12 ? 'am' : 'pm';
  return '${days[when.weekday - 1]} · $hour:$minute$period';
}

String _startedAgo(DateTime startedAt) {
  final ago = formatRelative(startedAt);
  return ago == 'now' ? 'Started just now' : 'Started $ago ago';
}

/// A calendar leaf: month over day. On air, it becomes the broadcast mark.
class _DateTile extends StatelessWidget {
  final Space space;
  const _DateTile({required this.space});

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    final text = Theme.of(context).textTheme;
    final when = space.scheduledFor;
    final tint = space.isLive
        ? colors.error
        : space.isOver
            ? colors.textLight
            : colors.accent;

    // Clamped: a 54-point tile cannot hold a day number at 200% text size,
    // and the same date is spelled out in the chip below for anyone who
    // needs it larger.
    return MediaQuery.withClampedTextScaling(
      maxScaleFactor: 1.3,
      child: Container(
        width: 54,
        constraints: const BoxConstraints(minHeight: 58),
        padding: const EdgeInsets.symmetric(vertical: 8),
        decoration: BoxDecoration(
          color: tint.withValues(alpha: space.isOver ? 0.08 : 0.12),
          borderRadius: BorderRadius.circular(16),
        ),
        child: space.isLive
            ? Icon(Icons.podcasts_rounded, color: tint, size: 26)
            : Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    _monthNames[when.month - 1].toUpperCase(),
                    style: text.labelSmall?.copyWith(
                      color: tint,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.8,
                    ),
                  ),
                  Text(
                    '${when.day}',
                    style: text.titleLarge?.copyWith(
                      color: space.isOver
                          ? colors.textSecondary
                          : colors.textPrimary,
                      fontWeight: FontWeight.w800,
                      height: 1.1,
                    ),
                  ),
                ],
              ),
      ),
    );
  }
}

/// Where the session stands, in a word or two.
class _StatusPill extends StatelessWidget {
  final Space space;
  const _StatusPill({required this.space});

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;

    final (String label, Color tint) = switch (space) {
      Space(isLive: true) => ('LIVE', colors.error),
      Space(isOver: true) => (space.statusLabel, colors.textSecondary),
      // Inside the join window: the room can be opened right now.
      Space(isOpen: true) => ('Ready', colors.success),
      _ => _countdown(space.scheduledFor, colors),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: space.isOver
            ? colors.surfaceVariant
            : tint.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (space.isLive) ...[
            _LiveDot(color: tint),
            const SizedBox(width: 6),
          ],
          Text(
            label,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: tint,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.4,
                ),
          ),
        ],
      ),
    );
  }

  /// `In 59m`, `In 3h`, `In 2d` — or `Missed`, for a session whose window
  /// closed without anyone going live.
  static (String, Color) _countdown(DateTime start, AppThemeColors colors) {
    final until = start.difference(DateTime.now());
    if (until.isNegative) return ('Missed', colors.warning);
    if (until.inMinutes < 60) return ('In ${until.inMinutes + 1}m', colors.accent);
    if (until.inHours < 24) return ('In ${until.inHours}h', colors.accent);
    return ('In ${until.inDays}d', colors.accent);
  }
}

/// The on-air dot, breathing. Still when the system asks for less motion.
class _LiveDot extends StatefulWidget {
  final Color color;
  const _LiveDot({required this.color});

  @override
  State<_LiveDot> createState() => _LiveDotState();
}

class _LiveDotState extends State<_LiveDot> with SingleTickerProviderStateMixin {
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 900),
  );
  late final Animation<double> _opacity = Tween<double>(begin: 0.35, end: 1)
      .animate(CurvedAnimation(parent: _pulse, curve: Curves.easeInOut));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _pulse
        ..stop()
        ..value = 1;
    } else if (!_pulse.isAnimating) {
      _pulse.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FadeTransition(
        opacity: _opacity,
        child: Container(
          width: 7,
          height: 7,
          decoration: BoxDecoration(color: widget.color, shape: BoxShape.circle),
        ),
      );
}

/// The main action and its quieter partner: side by side, or stacked full
/// width once large text would squeeze the main one down to a sliver.
class _Actions extends StatelessWidget {
  final Widget primary;
  final Widget secondary;
  const _Actions({required this.primary, required this.secondary});

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        // Width in unscaled points: a 256-point row at 1.0× fits both, at
        // 1.3× it does not.
        final room =
            constraints.maxWidth / MediaQuery.textScalerOf(context).scale(1);
        if (room < 230) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [primary, const SizedBox(height: 8), secondary],
          );
        }
        return Row(
          children: [
            Expanded(child: primary),
            const SizedBox(width: 10),
            secondary,
          ],
        );
      },
    );
  }
}

/// One fact about the session: when, how long, whether there is a door.
class _MetaChip extends StatelessWidget {
  final IconData icon;
  final String label;
  const _MetaChip({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: colors.surfaceVariant,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: colors.textSecondary),
          const SizedBox(width: 6),
          Text(
            label,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: colors.textSecondary,
                  fontWeight: FontWeight.w500,
                ),
          ),
        ],
      ),
    );
  }
}

/// How the session actually went.
///
/// Counted from `space_roster` rather than stored on the row: it is already
/// readable by this institution, and a denormalised count is one more thing
/// that can be wrong. The last figure is the one that matters — how many
/// listeners went on to share their passport.
class _Attendance extends StatefulWidget {
  final String spaceId;
  const _Attendance({required this.spaceId});

  @override
  State<_Attendance> createState() => _AttendanceState();
}

class _AttendanceState extends State<_Attendance> {
  List<SpaceRosterEntry>? _roster;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final rows = await context.read<SpacesProvider>().rosterFor(
        widget.spaceId,
      );
      if (mounted) setState(() => _roster = rows);
    } catch (_) {
      if (mounted) setState(() => _roster = const []);
    }
  }

  @override
  Widget build(BuildContext context) {
    final roster = _roster;
    final colors = Theme.of(context).extension<AppThemeColors>()!;
    final attended =
        roster?.where((r) => !r.isStaff && r.joinedAt != null).length ?? 0;
    final hands = roster?.where((r) => r.handRaisedAt != null).length ?? 0;
    final shared =
        roster?.where((r) => !r.isStaff && r.isIdentified).length ?? 0;

    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: colors.surfaceVariant,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Row(
          children: [
            _Stat(label: 'attended', value: attended),
            _Stat(label: 'asked to speak', value: hands),
            _Stat(label: 'shared a passport', value: shared),
          ],
        ),
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  final String label;
  final int value;
  const _Stat({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).extension<AppThemeColors>()!;
    return Expanded(
      child: Column(
        children: [
          Text('$value', style: Theme.of(context).textTheme.titleMedium),
          Text(
            label,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodySmall
                ?.copyWith(color: colors.textSecondary),
          ),
        ],
      ),
    );
  }
}

class _ScheduleSpaceSheet extends StatefulWidget {
  final String institutionId;
  final String hostProfileId;
  final bool isVerified;

  const _ScheduleSpaceSheet({
    required this.institutionId,
    required this.hostProfileId,
    required this.isVerified,
  });

  @override
  State<_ScheduleSpaceSheet> createState() => _ScheduleSpaceSheetState();
}

class _ScheduleSpaceSheetState extends State<_ScheduleSpaceSheet> {
  final _title = TextEditingController();
  final _description = TextEditingController();
  String _kind = 'admissions_hour';
  DateTime? _when;
  int _duration = 45;
  late bool _waitingRoom = !widget.isVerified;

  @override
  void dispose() {
    _title.dispose();
    _description.dispose();
    super.dispose();
  }

  /// What is still needed, or null when the form is ready.
  String? get _missing {
    if (_title.text.trim().isEmpty) return 'Give the session a title.';
    if (_when == null) return 'Pick when it starts.';
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).extension<AppThemeColors>()!;
    final spaces = context.watch<SpacesProvider>();

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Back',
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        centerTitle: true,
        title: const Text('Schedule a Space'),
      ),
      body: SafeArea(
        top: false,
        child: SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              TextField(
                controller: _title,
                maxLength: 120,
                // Without this the sheet never rebuilds as the title is typed, so
                // the Schedule button below — whose enabled test reads
                // `_title.text` — stays disabled however much you write.
                onChanged: (_) => setState(() {}),
                textCapitalization: TextCapitalization.sentences,
                decoration: const InputDecoration(
                  labelText: 'Title',
                  hintText: 'Computer Science admissions hour',
                  counterText: '',
                ),
              ),
              const SizedBox(height: 14),
              Text('What is it for', style: _fieldLabel(context)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final entry in AppConstants.spaceKinds.entries)
                    ChoiceChip(
                      label: Text(entry.value),
                      selected: _kind == entry.key,
                      // chipTheme.labelStyle carries no colour, so an unselected
                      // chip inherits one too pale to read. Both states are set
                      // here rather than leaning on the default.
                      labelStyle: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: _kind == entry.key
                            ? colors.accent
                            : colors.textPrimary,
                      ),
                      onSelected: (_) => setState(() => _kind = entry.key),
                    ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                AppConstants.spaceKindBlurbs[_kind] ?? '',
                style: Theme.of(context).textTheme.bodySmall
                    ?.copyWith(color: colors.textSecondary),
              ),
              const SizedBox(height: 14),
              TextField(
                controller: _description,
                maxLines: 3,
                maxLength: 600,
                decoration: const InputDecoration(
                  labelText: 'Description',
                  hintText: 'Bring your questions about entry requirements.',
                ),
              ),
              const SizedBox(height: 8),
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  _when == null
                      ? 'Pick a date and time'
                      : formatDateTime(_when!),
                ),
                trailing: const Icon(Icons.calendar_today_rounded, size: 18),
                onTap: _pickWhen,
              ),
              Row(
                children: [
                  Text('Minutes', style: _fieldLabel(context)),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Slider(
                      value: _duration.toDouble(),
                      min: 15,
                      max: 180,
                      divisions: 11,
                      label: '$_duration',
                      onChanged: (v) => setState(() => _duration = v.round()),
                    ),
                  ),
                  Text('$_duration'),
                ],
              ),
              // Deliberately NOT a disabled SwitchListTile. Disabling one greys
              // out its title and subtitle together, which made the sentence
              // explaining why it is locked the hardest thing on the screen to
              // read. The switch alone is locked; the words stay legible.
              //
              // Forced on until the institution is verified by a trigger in the
              // schema, so this is honesty about a rule rather than the rule.
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Let people in one at a time',
                          style: _fieldLabel(context),
                        ),
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            if (!widget.isVerified) ...[
                              Icon(
                                Icons.lock_outline_rounded,
                                size: 13,
                                color: colors.textSecondary,
                              ),
                              const SizedBox(width: 4),
                            ],
                            Expanded(
                              child: Text(
                                widget.isVerified
                                    ? 'Students wait until you admit them.'
                                    : 'Required until your institution is verified.',
                                style: Theme.of(context).textTheme.bodySmall
                                    ?.copyWith(color: colors.textSecondary),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  Switch(
                    value: _waitingRoom,
                    onChanged: widget.isVerified
                        ? (v) => setState(() => _waitingRoom = v)
                        : null,
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                'Students join to listen without sharing who they are. If one '
                'raises their hand, unmutes or writes in the chat, they are asked '
                'to share their Education Passport first — and then you see their '
                'name.',
                style: Theme.of(context).textTheme.bodySmall
                    ?.copyWith(color: colors.textLight, height: 1.45),
              ),
              const SizedBox(height: 20),
              if (_missing != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(
                    _missing!,
                    style: Theme.of(context).textTheme.bodySmall
                        ?.copyWith(color: colors.textSecondary),
                  ),
                ),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: spaces.busy || _missing != null
                      ? null
                      : () async {
                          final ok = await spaces.schedule(
                            institutionId: widget.institutionId,
                            hostProfileId: widget.hostProfileId,
                            title: _title.text,
                            description: _description.text.isEmpty
                                ? null
                                : _description.text,
                            kind: _kind,
                            scheduledFor: _when!,
                            durationMin: _duration,
                            requiresAdmission: _waitingRoom,
                          );
                          if (ok && context.mounted) {
                            Navigator.of(context).pop();
                          }
                        },
                  child: spaces.busy
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2.4),
                        )
                      : const Text('Schedule'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _pickWhen() async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: now,
      firstDate: now,
      lastDate: now.add(const Duration(days: 365)),
    );
    if (date == null || !mounted) return;

    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(now.add(const Duration(hours: 1))),
    );
    if (time == null || !mounted) return;

    setState(() {
      _when = DateTime(date.year, date.month, date.day, time.hour, time.minute);
    });
  }
}
