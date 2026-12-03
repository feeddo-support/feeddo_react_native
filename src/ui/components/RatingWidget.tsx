import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { FeeddoIcon } from './FeeddoIcon';
import { FeeddoTheme } from '../../theme/FeeddoTheme';

interface RatingWidgetProps {
  initialRating?: number;
  onRatingChanged: (rating: number) => void;
  readOnly?: boolean;
  theme?: FeeddoTheme;
}

export const RatingWidget: React.FC<RatingWidgetProps> = ({
  initialRating = 0,
  onRatingChanged,
  readOnly = false,
  theme,
}) => {
  const [currentRating, setCurrentRating] = useState(initialRating);

  useEffect(() => {
    setCurrentRating(initialRating);
  }, [initialRating]);

  const handlePress = (rating: number) => {
    if (readOnly) return;
    setCurrentRating(rating);
    onRatingChanged(rating);
  };

  return (
    <View style={styles.container}>
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const isFilled = starIndex <= currentRating;
        return (
          <TouchableOpacity
            key={starIndex}
            disabled={readOnly}
            onPress={() => handlePress(starIndex)}
            style={styles.starButton}
            activeOpacity={0.7}
          >
            <FeeddoIcon
              name={isFilled ? 'star' : 'star_border'}
              size={26}
              color="#F59E0B"
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  starButton: {
    padding: 4,
  },
});
