import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import { fonts } from '../theme/fonts';
import { AppText } from './ui';

/** Must match the expo-splash-screen plugin in app.json (`imageWidth`, `backgroundColor`). */
const LOGO = 240;
export const SPLASH_BG = colors.bg;
/** The mark fills 640/1024 of the splash canvas (see scripts/generate-logo.js). */
const MARK_HALF = (LOGO * 640) / 1024 / 2;
/** Minimum time on screen: the intro (~1.5s) plays, then the rings and dots idle for a moment before fading. */
const MIN_INTRO_MS = 3200;
/** How far each ring pulls away before the two snap together. */
const PULL = LOGO * 0.07;

const layers = {
  green: require('../../assets/brand/layer-green.png'),
  gold: require('../../assets/brand/layer-gold.png'),
  dot1: require('../../assets/brand/layer-dot-1.png'),
  dot2: require('../../assets/brand/layer-dot-2.png'),
};

/**
 * Brand intro shown while the session restores.
 *
 * Frame one matches the native splash exactly (the two rings, no dots, on paper), so hiding the
 * native splash is invisible. Then:
 *   1. the rings ease apart and snap back together with a springy "click": two piasters linking;
 *   2. the dots of ق drop in one after the other: "قرش… قرشين";
 *   3. the wordmark settles below;
 *   4. until the app is ready, the rings breathe and the dots keep clinking.
 */
export function BrandSplash({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const link = useRef(new Animated.Value(0)).current;   // 0 = together, 1 = pulled apart
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const words = useRef(new Animated.Value(0)).current;
  const idle = useRef(new Animated.Value(0)).current;
  const exit = useRef(new Animated.Value(0)).current;
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    const drop = (v: Animated.Value) => Animated.spring(v, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true });
    const intro = Animated.sequence([
      Animated.delay(150),
      Animated.timing(link, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(link, { toValue: 0, friction: 4, tension: 160, useNativeDriver: true }),
      drop(dot1),
      Animated.delay(90),
      drop(dot2),
      Animated.timing(words, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    intro.start(({ finished }) => {
      if (finished) Animated.loop(Animated.timing(idle, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true })).start();
    });

    const t = setTimeout(() => setIntroDone(true), MIN_INTRO_MS);
    return () => { clearTimeout(t); intro.stop(); idle.stopAnimation(); };
  }, [link, dot1, dot2, words, idle]);

  useEffect(() => {
    if (!ready || !introDone) return;
    Animated.timing(exit, { toValue: 1, duration: 450, easing: Easing.in(Easing.quad), useNativeDriver: true })
      .start(({ finished }) => finished && onDone());
  }, [ready, introDone, exit, onDone]);

  // Rings: pull apart on the intro, then a barely-there breath while waiting.
  const ringStyle = (dir: -1 | 1) => ({
    transform: [
      {
        translateX: Animated.add(
          link.interpolate({ inputRange: [0, 1], outputRange: [0, dir * PULL] }),
          idle.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, dir * 2.5, 0] }),
        ),
      },
      { scale: link.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }) },
    ],
  });

  const dropStyle = (v: Animated.Value, phase: number) => ({
    opacity: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
    transform: [{
      translateY: Animated.add(
        v.interpolate({ inputRange: [0, 1], outputRange: [-LOGO * 0.35, 0] }),
        // idle "clink": the dots bob out of phase, like two coins tapping
        idle.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: phase ? [0, 0, -5, 0, 0] : [0, -5, 0, 0, 0] }),
      ),
    }],
  });

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, { opacity: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}
      onLayout={() => { SplashScreen.hideAsync().catch(() => undefined); }}
      pointerEvents={ready && introDone ? 'none' : 'auto'}
    >
      <View style={styles.center}>
        <View style={styles.logo}>
          <Animated.Image source={layers.green} style={[styles.layer, ringStyle(-1)]} />
          <Animated.Image source={layers.gold} style={[styles.layer, ringStyle(1)]} />
          <Animated.Image source={layers.dot1} style={[styles.layer, dropStyle(dot1, 0)]} />
          <Animated.Image source={layers.dot2} style={[styles.layer, dropStyle(dot2, 1)]} />
        </View>
      </View>

      <Animated.View
        style={[styles.words, {
          opacity: words,
          transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
        }]}
      >
        <AppText style={styles.name}>قرشين</AppText>
        <AppText style={styles.tagline}>كل قرش في مكانه</AppText>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, backgroundColor: SPLASH_BG },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  logo: { width: LOGO, height: LOGO },
  layer: { position: 'absolute', width: LOGO, height: LOGO },
  words: { position: 'absolute', left: 0, right: 0, top: '50%', marginTop: MARK_HALF + 28, alignItems: 'center' },
  name: { fontFamily: fonts.black, fontSize: 34, lineHeight: 52, color: colors.primary, textAlign: 'center' },
  tagline: { fontFamily: fonts.semibold, fontSize: 15, color: colors.gold, textAlign: 'center' },
});
