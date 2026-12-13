import 'package:flutter/material.dart';
import 'package:livekit_client/livekit_client.dart';

import '../../../../core/theme/app_colors.dart';
import '../call_provider.dart';

/// One participant.
///
/// A call screen is the one place in this app that is dark whatever the system
/// theme says: video is the content, and a light chrome around it both washes
/// the picture out and glows in a dark room. So the colours here are literal
/// rather than from [AppThemeColors].
class ParticipantTile extends StatelessWidget {
  final CallPerson person;
  final bool screen;
  final bool compact;
  final VoidCallback? onPin;

  /// Shown on the card that stands in for your own shared screen.
  final VoidCallback? onStopSharing;

  const ParticipantTile({
    super.key,
    required this.person,
    this.screen = false,
    this.compact = false,
    this.onPin,
    this.onStopSharing,
  });

  @override
  Widget build(BuildContext context) {
    final track = screen ? person.screenTrack : person.videoTrack;

    // Never draw your OWN shared screen. The share captures the whole phone,
    // this tile included, so drawing it puts a picture of the screen inside
    // the screen — which is captured again, and again: an endless tunnel for
    // the presenter, and for everyone watching. Everyone else still gets the
    // real thing; the presenter is looking at their real screen already.
    final ownShare = screen && person.isLocal;

    return GestureDetector(
      onTap: onPin,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: const Color(0xFF16181C),
          borderRadius: BorderRadius.circular(compact ? 12 : 16),
          border: Border.all(
            color: person.isSpeaking ? Colors.white : const Color(0xFF2F3336),
            width: person.isSpeaking ? 2 : 1,
          ),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(compact ? 12 : 16),
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (ownShare)
                _SharingYourScreen(compact: compact, onStop: onStopSharing)
              else if (track != null)
                VideoTrackRenderer(
                  track,
                  // Contain for a shared screen — cropping someone's slides is
                  // worse than letterboxing them. The default mirrorMode is
                  // `auto`, which already flips a local camera and leaves a
                  // screen share alone, so a self-view reads the right way
                  // round without this widget knowing whose it is.
                  fit: screen ? VideoViewFit.contain : VideoViewFit.cover,
                )
              else
                _Initials(name: person.name, compact: compact),

              Positioned(
                left: 0,
                right: 0,
                bottom: 0,
                child: DecoratedBox(
                  decoration: const BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.bottomCenter,
                      end: Alignment.topCenter,
                      colors: [Colors.black87, Colors.transparent],
                    ),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(10, 18, 10, 8),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            person.isLocal ? '${person.name} (you)' : person.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: compact ? 11 : 13,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        if (person.handRaised)
                          const Icon(Icons.back_hand_rounded,
                              size: 14, color: Color(0xFFFBBF24)),
                        if (!person.micOn)
                          const Padding(
                            padding: EdgeInsets.only(left: 4),
                            child: Icon(Icons.mic_off_rounded,
                                size: 14, color: Colors.white70),
                          ),
                      ],
                    ),
                  ),
                ),
              ),

              // isModerator, not isStaff: an appointed moderator wears the
              // badge too, so the room can see who to ask.
              if (person.isModerator && !compact)
                Positioned(
                  top: 8,
                  left: 8,
                  child: _Pill(label: person.role.toUpperCase()),
                ),
              if (screen)
                const Positioned(
                  top: 8,
                  right: 8,
                  child: Icon(Icons.screen_share_rounded,
                      size: 16, color: Colors.white),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// What the presenter sees in place of their own shared screen.
class _SharingYourScreen extends StatelessWidget {
  final bool compact;
  final VoidCallback? onStop;
  const _SharingYourScreen({required this.compact, this.onStop});

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: const Color(0xFF202327),
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(20),
          // Scales down rather than overflowing when the phone turns
          // landscape and the tile gets short.
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.screen_share_rounded,
                    size: compact ? 24 : 40, color: Colors.white),
                SizedBox(height: compact ? 6 : 12),
                Text(
                  "You're sharing your screen",
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: compact ? 12 : 17,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                if (!compact) ...[
                  const SizedBox(height: 6),
                  const Text(
                    'Everyone in this session can see it.\n'
                    'Switch to the app you want to show.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Colors.white60, fontSize: 13, height: 1.4),
                  ),
                  if (onStop != null) ...[
                    const SizedBox(height: 18),
                    FilledButton.icon(
                      onPressed: onStop,
                      icon: const Icon(Icons.stop_screen_share_rounded, size: 18),
                      label: const Text('Stop sharing'),
                      style: FilledButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: Colors.black,
                        shape: const StadiumBorder(),
                        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                      ),
                    ),
                  ],
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Initials extends StatelessWidget {
  final String name;
  final bool compact;
  const _Initials({required this.name, required this.compact});

  @override
  Widget build(BuildContext context) {
    final cleaned = name.replaceAll('@', '').trim();
    final letter = cleaned.isEmpty ? '?' : cleaned[0].toUpperCase();
    return ColoredBox(
      color: const Color(0xFF202327),
      child: Center(
        child: Text(
          letter,
          style: TextStyle(
            color: Colors.white70,
            fontSize: compact ? 20 : 34,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}

class _Pill extends StatelessWidget {
  final String label;
  const _Pill({required this.label});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(
          color: Colors.white24,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          label,
          style: const TextStyle(
            color: Colors.white,
            fontSize: 9,
            fontWeight: FontWeight.w800,
            letterSpacing: 0.8,
          ),
        ),
      );
}
