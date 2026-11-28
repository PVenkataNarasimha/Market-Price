import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';

type ChickenLoaderProps = { message?: string };

const NATIVE = Platform.OS !== 'web';
const TEETH = [0, 1, 2, 3];
const TEETH_BOTTOM = [0, 1, 2, 3, 4];

type Pt = [number, number];

// Crack lines in egg coordinates (egg box is 96 x 118). Three groups appear one after another.
const CRACKS: Pt[][][] = [
  // top-left: grows up from a seam peak
  [[[28, 60], [34, 51], [29, 43], [36, 35]], [[34, 51], [41, 48]]],
  // top-right
  [[[68, 60], [62, 51], [69, 43], [63, 35]], [[62, 51], [55, 49]]],
  // lower: grows down from a seam valley
  [[[38, 68], [44, 76], [40, 84], [47, 91]], [[44, 76], [52, 78]]],
];

function Crack({ points }: { points: Pt[] }) {
  return (
    <>
      {points.slice(1).map((p, i) => {
        const [x1, y1] = points[i];
        const [x2, y2] = p;
        const len = Math.hypot(x2 - x1, y2 - y1);
        const angle = Math.atan2(y2 - y1, x2 - x1);
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: (x1 + x2) / 2 - len / 2,
              top: (y1 + y2) / 2 - 1,
              width: len + 1,
              height: 2,
              borderRadius: 1,
              backgroundColor: '#7A5A2E',
              transform: [{ rotate: `${angle}rad` }],
            }}
          />
        );
      })}
    </>
  );
}

const to = (
  v: Animated.Value,
  toValue: number,
  duration: number,
  easing: (t: number) => number = Easing.inOut(Easing.cubic)
) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: NATIVE });

/**
 * Egg wobbles, cracks appear in three stages, the shell pops open along its
 * serrated edge, and a chick springs out, hops twice, blinks and tucks back in.
 */
export function ChickenLoader({ message = 'Loading...' }: ChickenLoaderProps) {
  const [wobble] = useState(() => new Animated.Value(0));
  const [crack] = useState(() => new Animated.Value(0));
  const [crackFade] = useState(() => new Animated.Value(1));
  const [hatch] = useState(() => new Animated.Value(0));
  const [rise] = useState(() => new Animated.Value(0));
  const [bounce] = useState(() => new Animated.Value(0));
  const [blink] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const shake = (amp: number) =>
      Animated.sequence([
        to(wobble, -amp, 70),
        to(wobble, amp, 110),
        to(wobble, -amp * 0.6, 90),
        to(wobble, amp * 0.4, 80),
        to(wobble, 0, 70, Easing.out(Easing.cubic)),
      ]);
    const crackTo = (value: number, delay: number, dur: number) =>
      Animated.sequence([Animated.delay(delay), to(crack, value, dur, Easing.out(Easing.quad))]);
    const hop = (dir: number) => to(bounce, dir, 160, dir ? Easing.out(Easing.quad) : Easing.in(Easing.quad));

    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(200),
        // 1-3. Three shakes, each one cracks the shell a bit more
        Animated.parallel([shake(0.35), crackTo(0.33, 100, 200)]),
        Animated.delay(100),
        Animated.parallel([shake(0.6), crackTo(0.66, 100, 200)]),
        Animated.delay(100),
        Animated.parallel([shake(1), crackTo(1, 150, 250)]),
        Animated.delay(100),
        // 4. Shell pops open, chick springs out with a little overshoot
        Animated.parallel([
          to(crackFade, 0, 100),
          to(hatch, 1, 420, Easing.out(Easing.cubic)),
          Animated.sequence([
            Animated.delay(80),
            to(rise, 1, 520, Easing.out(Easing.back(1.6))),
          ]),
        ]),
        // 5. Double hop + blink
        Animated.delay(20),
        Animated.parallel([
          Animated.sequence([hop(1), hop(0), hop(1), hop(0)]),
          Animated.sequence([
            Animated.delay(80),
            to(blink, 0.1, 60),
            to(blink, 1, 80),
          ]),
        ]),
        Animated.delay(220),
        // 6. Tuck back in and reset
        Animated.parallel([to(rise, 0, 260), to(hatch, 0, 300)]),
        Animated.parallel([to(crack, 0, 1), to(crackFade, 1, 1)]),
        Animated.delay(200),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [blink, bounce, crack, crackFade, hatch, rise, wobble]);

  const eggRotate = wobble.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-9deg', '0deg', '9deg'] });
  const topY = hatch.interpolate({ inputRange: [0, 1], outputRange: [0, -36] });
  const topX = hatch.interpolate({ inputRange: [0, 1], outputRange: [0, -12] });
  const topRot = hatch.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-26deg'] });

  const chickY = Animated.add(
    rise.interpolate({ inputRange: [0, 1], outputRange: [26, -15] }),
    bounce.interpolate({ inputRange: [0, 1], outputRange: [0, -7] })
  );
  const chickScale = rise.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] });
  const chickOpacity = rise.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] });
  const wingL = bounce.interpolate({ inputRange: [0, 1], outputRange: ['16deg', '-28deg'] });
  const wingR = bounce.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', '28deg'] });

  const sparkleOpacity = hatch.interpolate({ inputRange: [0, 0.5, 0.85, 1], outputRange: [0, 0, 1, 0.75] });
  const sparkleY = hatch.interpolate({ inputRange: [0, 1], outputRange: [6, -4] });
  const shadowScale = Animated.subtract(
    1,
    Animated.add(bounce.interpolate({ inputRange: [0, 1], outputRange: [0, 0.12] }), 0)
  );

  const stageOpacity = (a: number, b: number) =>
    crack.interpolate({ inputRange: [a, b], outputRange: [0, 1], extrapolate: 'clamp' });

  return (
    <View style={styles.container}>
      <View style={styles.stage}>
        <Animated.View style={[styles.sparklesRow, { opacity: sparkleOpacity, transform: [{ translateY: sparkleY }] }]}>
          <View style={[styles.sparkleTick, styles.sparkleLeft]} />
          <View style={[styles.sparkleTick, styles.sparkleCenter]} />
          <View style={[styles.sparkleTick, styles.sparkleRight]} />
        </Animated.View>

        <Animated.View style={[styles.eggWrapper, { transform: [{ rotate: eggRotate }] }]}>
          {/* Chick */}
          <Animated.View
            style={[styles.chickContainer, { opacity: chickOpacity, transform: [{ translateY: chickY }, { scale: chickScale }] }]}
          >
            <Animated.View style={[styles.wing, styles.wingLeft, { transform: [{ rotate: wingL }] }]} />
            <Animated.View style={[styles.wing, styles.wingRight, { transform: [{ rotate: wingR }] }]} />
            <View style={styles.chickHead}>
              <View style={styles.chickHighlight} />
              <View style={styles.crestContainer}>
                <View style={[styles.crestPlume, styles.crestLeft]} />
                <View style={[styles.crestPlume, styles.crestCenter]} />
                <View style={[styles.crestPlume, styles.crestRight]} />
              </View>
              <View style={styles.eyesRow}>
                <Animated.View style={[styles.eye, { transform: [{ scaleY: blink }] }]}>
                  <View style={styles.eyeSparkle} />
                </Animated.View>
                <Animated.View style={[styles.eye, { transform: [{ scaleY: blink }] }]}>
                  <View style={styles.eyeSparkle} />
                </Animated.View>
              </View>
              <View style={styles.cheeksRow}>
                <View style={styles.cheek} />
                <View style={styles.cheek} />
              </View>
              <View style={styles.beakWrapper}>
                <View style={styles.beakBorder} />
                <View style={styles.beakFill} />
              </View>
            </View>
          </Animated.View>

          {/* Top shell: 4 teeth pointing down */}
          <Animated.View
            style={[styles.topShellAnchor, { transform: [{ translateX: topX }, { translateY: topY }, { rotate: topRot }] }]}
          >
            <View style={styles.topShell}>
              <View style={styles.shellHighlight} />
              <View style={[styles.speckle, { left: 54, top: 14 }]} />
              <View style={[styles.speckle, { left: 62, top: 26, width: 2, height: 2 }]} />
              <View style={[styles.speckle, { left: 20, top: 30, width: 2, height: 2 }]} />
            </View>
            <View style={styles.topTeethRow}>
              {TEETH.map((i) => (
                <View key={i} style={styles.topToothWrapper}>
                  <View style={styles.topToothBorder} />
                  <View style={styles.topToothFill} />
                </View>
              ))}
            </View>
          </Animated.View>

          {/* Bottom shell: 5 teeth pointing up, offset half a tooth so they interlock exactly */}
          <View style={styles.bottomShellAnchor}>
            <View style={styles.bottomTeethClip}>
              <View style={styles.bottomTeethRow}>
                {TEETH_BOTTOM.map((i) => (
                  <View key={i} style={styles.bottomToothWrapper}>
                    <View style={styles.bottomToothBorder} />
                    <View style={styles.bottomToothFill} />
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.bottomShell}>
              <View style={styles.bottomShellShadow} />
              <View style={[styles.speckle, { left: 18, top: 18 }]} />
              <View style={[styles.speckle, { left: 52, top: 30, width: 2, height: 2 }]} />
            </View>
          </View>

          {/* Cracks: appear in 3 stages, vanish when the shell opens */}
          <Animated.View pointerEvents="none" style={[styles.cracksLayer, { opacity: crackFade }]}>
            {CRACKS.map((group, gi) => (
              <Animated.View
                key={gi}
                style={[StyleSheet.absoluteFill, { opacity: stageOpacity(gi / 3, gi / 3 + 0.33) }]}
              >
                {group.map((pts, i) => (
                  <Crack key={i} points={pts} />
                ))}
              </Animated.View>
            ))}
          </Animated.View>
        </Animated.View>

        <Animated.View style={[styles.shadow, { transform: [{ scaleX: shadowScale }] }]} />
      </View>

      <Text style={styles.loadingText}>{message}</Text>
    </View>
  );
}

const SHELL = '#FFF6E6';
const EDGE = '#CFA96E';
const CHICK = '#FFD84D';
const CHICK_EDGE = '#E8A317';

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF9F6', justifyContent: 'center', alignItems: 'center', padding: 20 },
  stage: { width: 150, height: 162, alignItems: 'center', justifyContent: 'flex-end' },
  sparklesRow: {
    position: 'absolute', top: 4, width: 96, height: 20,
    flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14,
  },
  sparkleTick: { width: 3, height: 10, borderRadius: 1.5, backgroundColor: '#F59E0B' },
  sparkleLeft: { transform: [{ rotate: '-28deg' }, { translateY: 4 }] },
  sparkleCenter: { backgroundColor: '#F44336', height: 12 },
  sparkleRight: { transform: [{ rotate: '28deg' }, { translateY: 4 }] },
  eggWrapper: { width: 96, height: 118, alignItems: 'center', justifyContent: 'flex-end' },
  cracksLayer: { position: 'absolute', top: 0, left: 0, width: 96, height: 118, zIndex: 4 },
  speckle: { position: 'absolute', width: 3, height: 3, borderRadius: 2, backgroundColor: '#D9B98A', opacity: 0.8 },

  chickContainer: { position: 'absolute', bottom: 38, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  chickHead: {
    width: 56, height: 54, borderRadius: 28, backgroundColor: CHICK,
    borderWidth: 2, borderColor: CHICK_EDGE, alignItems: 'center', justifyContent: 'center',
  },
  chickHighlight: {
    position: 'absolute', top: 3, width: 42, height: 26, borderRadius: 20,
    backgroundColor: '#FFEB99', opacity: 0.75,
  },
  crestContainer: { position: 'absolute', top: -10, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
  crestPlume: { backgroundColor: CHICK, borderWidth: 1.5, borderColor: CHICK_EDGE, borderRadius: 6 },
  crestLeft: { width: 7, height: 9, transform: [{ rotate: '-28deg' }, { translateX: 2 }] },
  crestCenter: { width: 8, height: 12, zIndex: 2 },
  crestRight: { width: 7, height: 9, transform: [{ rotate: '28deg' }, { translateX: -2 }] },
  eyesRow: { flexDirection: 'row', justifyContent: 'space-between', width: 30, marginTop: 4 },
  eye: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#1E293B', padding: 1.5 },
  eyeSparkle: { width: 2.5, height: 2.5, borderRadius: 1.5, backgroundColor: '#FFFFFF' },
  cheeksRow: { flexDirection: 'row', justifyContent: 'space-between', width: 40, marginTop: 2 },
  cheek: { width: 8, height: 4.5, borderRadius: 4, backgroundColor: '#FF8A65', opacity: 0.6 },
  beakWrapper: { alignItems: 'center', justifyContent: 'center', marginTop: -2 },
  beakBorder: {
    width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 9,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#C2410C',
  },
  beakFill: {
    position: 'absolute', top: 0.5, width: 0, height: 0,
    borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 6.5,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#FB923C',
  },
  wing: {
    position: 'absolute', bottom: 12, width: 14, height: 20, borderRadius: 8,
    backgroundColor: '#FFCA28', borderWidth: 2, borderColor: CHICK_EDGE,
  },
  wingLeft: { left: -10 },
  wingRight: { right: -10 },

  topShellAnchor: { position: 'absolute', top: 16, left: 8, width: 80, zIndex: 3 },
  topShell: {
    width: 80, height: 44, backgroundColor: SHELL, borderTopLeftRadius: 40, borderTopRightRadius: 40,
    borderWidth: 2, borderBottomWidth: 0, borderColor: EDGE, overflow: 'hidden',
  },
  shellHighlight: {
    position: 'absolute', top: 8, left: 12, width: 11, height: 20, borderRadius: 6,
    backgroundColor: '#FFFFFF', opacity: 0.9, transform: [{ rotate: '22deg' }],
  },
  topTeethRow: { flexDirection: 'row', width: 80 },
  topToothWrapper: { width: 20, height: 8, alignItems: 'center' },
  topToothBorder: {
    width: 0, height: 0, borderLeftWidth: 10, borderRightWidth: 10, borderTopWidth: 8,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: EDGE,
  },
  topToothFill: {
    position: 'absolute', top: -1, width: 0, height: 0,
    borderLeftWidth: 8, borderRightWidth: 8, borderTopWidth: 6.5,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: SHELL,
  },
  bottomShellAnchor: { position: 'absolute', top: 60, left: 8, width: 80, zIndex: 2 },
  bottomTeethClip: { width: 80, height: 9, overflow: 'hidden' },
  bottomTeethRow: { flexDirection: 'row', width: 100, marginLeft: -10 },
  bottomToothWrapper: { width: 20, height: 8, alignItems: 'center' },
  bottomToothBorder: {
    width: 0, height: 0, borderLeftWidth: 10, borderRightWidth: 10, borderBottomWidth: 8,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: EDGE,
  },
  bottomToothFill: {
    position: 'absolute', bottom: -1, width: 0, height: 0,
    borderLeftWidth: 8, borderRightWidth: 8, borderBottomWidth: 6.5,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: SHELL,
  },
  bottomShell: {
    width: 80, height: 50, marginTop: -1, backgroundColor: SHELL, borderBottomLeftRadius: 40, borderBottomRightRadius: 40,
    borderWidth: 2, borderTopWidth: 0, borderColor: EDGE, overflow: 'hidden',
  },
  bottomShellShadow: {
    position: 'absolute', right: 2, bottom: 2, width: 58, height: 30,
    borderBottomRightRadius: 34, borderBottomLeftRadius: 16, backgroundColor: '#F1DDBA', opacity: 0.7,
  },
  shadow: { width: 74, height: 11, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.12)', marginTop: 7 },
  loadingText: { marginTop: 18, fontSize: 16, fontWeight: '700', color: '#F44336', letterSpacing: 0.5 },
});
