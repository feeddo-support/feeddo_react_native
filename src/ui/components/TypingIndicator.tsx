import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { FeeddoTheme } from '../../theme/FeeddoTheme';

interface TypingIndicatorProps {
  color?: string;
  size?: number;
  theme?: FeeddoTheme;
}

export const TypingIndicator: React.FC<TypingIndicatorProps> = ({
  color,
  size = 6,
  theme,
}) => {
  const effectiveTheme = theme ?? FeeddoTheme.light();
  const dotColor = color ?? effectiveTheme.colors.textSecondary;

  const anim1 = useRef(new Animated.Value(0)).current;
  const anim2 = useRef(new Animated.Value(0)).current;
  const anim3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const createBouncingAnimation = (anim: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
        ])
      );
    };

    const a1 = createBouncingAnimation(anim1, 0);
    const a2 = createBouncingAnimation(anim2, 200);
    const a3 = createBouncingAnimation(anim3, 400);

    a1.start();
    a2.start();
    a3.start();

    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [anim1, anim2, anim3]);

  const renderDot = (anim: Animated.Value) => {
    const translateY = anim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, -4],
    });
    const opacity = anim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.4, 1.0],
    });

    return (
      <Animated.View
        style={[
          styles.dot,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: dotColor,
            opacity,
            transform: [{ translateY }],
          },
        ]}
      />
    );
  };

  return (
    <View style={styles.container}>
      {renderDot(anim1)}
      {renderDot(anim2)}
      {renderDot(anim3)}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  dot: {
    marginHorizontal: 2,
  },
});
