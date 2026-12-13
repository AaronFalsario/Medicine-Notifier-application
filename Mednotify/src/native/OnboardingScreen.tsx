import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

type OnboardingScreenProps = {
  onComplete: () => void;
};

const pages = [
  {
    eyebrow: 'WELCOME TO MEDNOTIFY',
    title: 'A calmer way to remember each dose.',
    description: 'Bring your daily medicine routine together in one clear, friendly place.',
    details: ['Add medicines and set a daily time', 'Keep dosage instructions close at hand'],
    illustration: '＋',
    label: 'Medicine capsule illustration',
  },
  {
    eyebrow: 'YOUR ROUTINE, AT A GLANCE',
    title: 'Know what is coming up.',
    description: 'See your next reminder and check off doses as you take them.',
    details: ['Get reminders on your phone', 'Snooze a dose when you need a little more time'],
    illustration: '◷',
    label: 'Reminder clock illustration',
  },
  {
    eyebrow: 'SMALL STEPS ADD UP',
    title: 'See your progress over time.',
    description: 'Review your recent dose history and keep your routine moving forward.',
    details: ['Track today’s progress', 'Review recently completed doses'],
    illustration: '✓',
    label: 'Progress illustration',
  },
  {
    eyebrow: 'A ROUTINE THAT FITS YOU',
    title: 'Keep the details that matter close.',
    description: 'Save medicine instructions and keep an eye on your remaining stock.',
    details: ['Add personal instructions for each medicine', 'Track stock and get low-stock reminders'],
    illustration: '♡',
    label: 'Medicine care illustration',
  },
];

export default function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [float] = useState(() => new Animated.Value(0));
  const [tilt] = useState(() => new Animated.Value(0));
  const [activeIndex, setActiveIndex] = useState(0);
  const { width, height } = useWindowDimensions();
  const pageWidth = width - 40;
  const compact = height < 700;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(float, { toValue: 1, duration: 1500, useNativeDriver: true }),
          Animated.timing(tilt, { toValue: 1, duration: 1500, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(float, { toValue: 0, duration: 1500, useNativeDriver: true }),
          Animated.timing(tilt, { toValue: 0, duration: 1500, useNativeDriver: true }),
        ]),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [float, tilt]);

  const goToPage = (index: number) => {
    scrollRef.current?.scrollTo({ x: index * pageWidth, animated: true });
    setActiveIndex(index);
  };

  const updateActivePage = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setActiveIndex(Math.round(event.nativeEvent.contentOffset.x / pageWidth));
  };

  const lastPage = activeIndex === pages.length - 1;
  const floatY = float.interpolate({ inputRange: [0, 1], outputRange: [5, -5] });
  const rotate = tilt.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] });

  return (
    <View style={styles.page}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}><Text style={styles.brandPlus}>+</Text></View>
          <Text style={styles.brand}>med<Text style={styles.brandAccent}>notify</Text></Text>
        </View>
        <Pressable accessibilityRole="button" onPress={onComplete} hitSlop={10}>
          <Text style={styles.skip}>Skip</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={updateActivePage}
        accessibilityLabel={`Introduction page ${activeIndex + 1} of ${pages.length}`}
      >
        {pages.map((page) => (
          <View key={page.eyebrow} style={[styles.slide, { width: pageWidth }]}>
            <View style={[styles.artPanel, compact && styles.artPanelCompact]}>
              <View pointerEvents="none" style={styles.artGlow} />
              <View style={styles.orbit} />
              <View style={styles.orbitInner} />
              <Animated.View
                style={[
                  styles.illustrationCard,
                  { transform: [{ translateY: floatY }, { rotate }] },
                ]}
                accessibilityLabel={page.label}
              >
                <Text style={styles.illustrationIcon}>{page.illustration}</Text>
              </Animated.View>
              <View style={styles.artBadge}>
                <Text style={styles.artBadgeText}>daily care</Text>
              </View>
              <View style={styles.artSpark}><Text style={styles.sparkText}>+</Text></View>
            </View>

            <Text style={styles.eyebrow}>{page.eyebrow}</Text>
            <Text style={[styles.title, compact && styles.titleCompact]}>{page.title}</Text>
            <Text style={styles.description}>{page.description}</Text>
            <View style={styles.details}>
              {page.details.map((detail) => (
                <View key={detail} style={styles.detailRow}>
                  <View style={styles.check}><Text style={styles.checkText}>✓</Text></View>
                  <Text style={styles.detailText}>{detail}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.pagination} accessibilityLabel={`Page ${activeIndex + 1} of ${pages.length}`}>
          {pages.map((page, index) => (
            <Pressable
              key={page.eyebrow}
              accessibilityRole="button"
              accessibilityLabel={`Go to introduction page ${index + 1}`}
              accessibilityState={{ selected: activeIndex === index }}
              onPress={() => goToPage(index)}
              style={[styles.dot, activeIndex === index && styles.activeDot]}
            />
          ))}
        </View>
        <Text style={styles.pageCount}>{activeIndex + 1} / {pages.length}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => (lastPage ? onComplete() : goToPage(activeIndex + 1))}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
        >
          <Text style={styles.primaryButtonText}>{lastPage ? 'Get started' : 'Continue'}</Text>
          <Text style={styles.primaryButtonArrow}>→</Text>
        </Pressable>
        <Text style={styles.safety}>For personal tracking only. Follow your healthcare provider’s instructions.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f8f5', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  header: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  brandMark: { width: 28, height: 28, borderRadius: 9, backgroundColor: '#287f68', alignItems: 'center', justifyContent: 'center' },
  brandPlus: { color: '#fff', fontSize: 22, lineHeight: 25, fontWeight: '700' },
  brand: { color: '#1e3933', fontSize: 18, fontWeight: '800', letterSpacing: -0.5, marginLeft: 8 },
  brandAccent: { color: '#287f68' },
  skip: { color: '#60776d', fontSize: 14, fontWeight: '600', padding: 8 },
  slide: { flex: 1, paddingHorizontal: 2, justifyContent: 'center' },
  artPanel: { height: 218, marginBottom: 24, borderRadius: 24, backgroundColor: '#e4f2eb', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  artPanelCompact: { height: 150, marginBottom: 17 },
  artGlow: { position: 'absolute', width: 210, height: 210, borderRadius: 105, right: -72, top: -98, backgroundColor: '#d2e8dc' },
  orbit: { position: 'absolute', width: 190, height: 190, borderRadius: 95, borderWidth: 1, borderColor: 'rgba(40,127,104,0.17)', transform: [{ scaleX: 1.4 }, { rotate: '-22deg' }] },
  orbitInner: { position: 'absolute', width: 130, height: 130, borderRadius: 65, borderWidth: 1, borderColor: 'rgba(40,127,104,0.12)', transform: [{ scaleY: 0.7 }, { rotate: '25deg' }] },
  illustrationCard: { width: 82, height: 82, borderRadius: 26, backgroundColor: '#287f68', alignItems: 'center', justifyContent: 'center', shadowColor: '#1f5a45', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  illustrationIcon: { color: '#fff', fontSize: 42, fontWeight: '600' },
  artBadge: { position: 'absolute', right: 22, bottom: 20, backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14 },
  artBadgeText: { color: '#477563', fontSize: 10, fontWeight: '700' },
  artSpark: { position: 'absolute', top: 36, left: 36, width: 26, height: 26, borderRadius: 9, backgroundColor: '#f0c6a9', alignItems: 'center', justifyContent: 'center' },
  sparkText: { color: '#975e40', fontSize: 19, fontWeight: '700', lineHeight: 22 },
  eyebrow: { color: '#558071', fontSize: 9, letterSpacing: 1.5, fontWeight: '800', marginBottom: 8 },
  title: { color: '#203b34', fontSize: 31, lineHeight: 37, fontWeight: '800', letterSpacing: -0.7 },
  titleCompact: { fontSize: 27, lineHeight: 32 },
  description: { color: '#6e7d79', fontSize: 14, lineHeight: 21, marginTop: 10 },
  details: { gap: 10, marginTop: 18 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: { width: 21, height: 21, borderRadius: 11, backgroundColor: '#dcefe5', alignItems: 'center', justifyContent: 'center' },
  checkText: { color: '#287f68', fontSize: 12, fontWeight: '800' },
  detailText: { flex: 1, color: '#4e675b', fontSize: 12, lineHeight: 17 },
  footer: { alignItems: 'center', paddingTop: 10 },
  pagination: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 18 },
  dot: { width: 8, height: 8, borderRadius: 5, backgroundColor: '#c9d8ce' },
  activeDot: { width: 24, backgroundColor: '#287f68' },
  pageCount: { color: '#899790', fontSize: 10, marginTop: 3 },
  primaryButton: { width: '100%', minHeight: 48, borderRadius: 13, backgroundColor: '#287f68', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', marginTop: 8 },
  primaryButtonText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  primaryButtonArrow: { color: '#fff', fontSize: 17, marginLeft: 9 },
  pressed: { opacity: 0.84 },
  safety: { color: '#899790', fontSize: 9, textAlign: 'center', marginTop: 9 },
});
