import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export type FeeddoIconName =
  | 'edit'
  | 'send'
  | 'arrow_up'
  | 'arrow_down'
  | 'arrow_back'
  | 'arrow_forward'
  | 'chevron_right'
  | 'close'
  | 'notifications'
  | 'chat'
  | 'lightbulb'
  | 'ticket'
  | 'bug'
  | 'tune'
  | 'add'
  | 'star'
  | 'star_border'
  | 'check'
  | 'check_circle'
  | 'attach'
  | 'person'
  | 'code'
  | 'inbox'
  | 'error'
  | 'info'
  | 'pending'
  | 'play'
  | 'add_comment';

interface FeeddoIconProps {
  name: FeeddoIconName;
  size?: number;
  color?: string;
}

// -------------------------------------------------------------
// Real Vector Icon Implementations matching Flutter Material UI
// -------------------------------------------------------------

const BellIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  const w = size * 0.65;
  const h = size * 0.7;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Top hanger loop */}
      <View
        style={{
          width: size * 0.16,
          height: size * 0.12,
          borderTopLeftRadius: size * 0.08,
          borderTopRightRadius: size * 0.08,
          borderWidth: stroke,
          borderBottomWidth: 0,
          borderColor: color,
        }}
      />
      {/* Dome body */}
      <View
        style={{
          width: w,
          height: h * 0.68,
          borderTopLeftRadius: w / 2,
          borderTopRightRadius: w / 2,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          borderWidth: stroke,
          borderColor: color,
          borderBottomWidth: 0,
        }}
      />
      {/* Bottom lip */}
      <View
        style={{
          width: size * 0.76,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
        }}
      />
      {/* Clapper */}
      <View
        style={{
          width: size * 0.2,
          height: size * 0.1,
          borderBottomLeftRadius: size * 0.1,
          borderBottomRightRadius: size * 0.1,
          backgroundColor: color,
          marginTop: 1,
        }}
      />
    </View>
  );
};

const ChatIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  const w = size * 0.82;
  const h = size * 0.64;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: w,
          height: h,
          borderRadius: size * 0.18,
          borderWidth: stroke,
          borderColor: color,
          position: 'relative',
        }}
      >
        {/* Tail */}
        <View
          style={{
            position: 'absolute',
            bottom: -stroke * 2.2,
            left: size * 0.1,
            width: 0,
            height: 0,
            borderTopWidth: size * 0.18,
            borderTopColor: color,
            borderRightWidth: size * 0.16,
            borderRightColor: 'transparent',
          }}
        />
      </View>
    </View>
  );
};

const LightbulbIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  const radius = size * 0.28;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Bulb globe */}
      <View
        style={{
          width: radius * 2,
          height: radius * 2,
          borderRadius: radius,
          borderWidth: stroke,
          borderColor: color,
        }}
      />
      {/* Base neck */}
      <View
        style={{
          width: size * 0.28,
          height: size * 0.14,
          borderLeftWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          marginTop: -stroke,
        }}
      />
      {/* Contact tip */}
      <View
        style={{
          width: size * 0.2,
          height: size * 0.08,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          backgroundColor: color,
          marginTop: 1,
        }}
      />
    </View>
  );
};

const TicketIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  const w = size * 0.86;
  const h = size * 0.58;
  const notch = size * 0.14;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: w,
          height: h,
          borderRadius: 3,
          borderWidth: stroke,
          borderColor: color,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          overflow: 'hidden',
        }}
      >
        {/* Left notch cutout */}
        <View
          style={{
            width: notch,
            height: notch * 2,
            borderRadius: notch,
            borderWidth: stroke,
            borderColor: color,
            marginLeft: -notch - stroke,
          }}
        />
        {/* Perforated center divider */}
        <View
          style={{
            width: stroke,
            height: '60%',
            borderStyle: 'dashed',
            borderLeftWidth: stroke,
            borderLeftColor: color,
          }}
        />
        {/* Right notch cutout */}
        <View
          style={{
            width: notch,
            height: notch * 2,
            borderRadius: notch,
            borderWidth: stroke,
            borderColor: color,
            marginRight: -notch - stroke,
          }}
        />
      </View>
    </View>
  );
};

const BugIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Antennae */}
      <View style={{ flexDirection: 'row', width: size * 0.44, justifyContent: 'space-between' }}>
        <View style={{ width: stroke, height: size * 0.14, backgroundColor: color, transform: [{ rotate: '-30deg' }] }} />
        <View style={{ width: stroke, height: size * 0.14, backgroundColor: color, transform: [{ rotate: '30deg' }] }} />
      </View>
      {/* Head */}
      <View
        style={{
          width: size * 0.36,
          height: size * 0.14,
          borderTopLeftRadius: size * 0.18,
          borderTopRightRadius: size * 0.18,
          backgroundColor: color,
          marginTop: -1,
        }}
      />
      {/* Body with legs */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 1 }}>
        <View style={{ gap: 3, marginRight: 2 }}>
          <View style={{ width: size * 0.12, height: stroke, backgroundColor: color }} />
          <View style={{ width: size * 0.12, height: stroke, backgroundColor: color }} />
        </View>
        <View
          style={{
            width: size * 0.44,
            height: size * 0.44,
            borderRadius: size * 0.22,
            borderWidth: stroke,
            borderColor: color,
            alignItems: 'center',
          }}
        >
          <View style={{ width: stroke, height: '100%', backgroundColor: color }} />
        </View>
        <View style={{ gap: 3, marginLeft: 2 }}>
          <View style={{ width: size * 0.12, height: stroke, backgroundColor: color }} />
          <View style={{ width: size * 0.12, height: stroke, backgroundColor: color }} />
        </View>
      </View>
    </View>
  );
};

const InboxIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  const w = size * 0.84;
  const h = size * 0.64;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: w,
          height: h,
          borderRadius: 3,
          borderWidth: stroke,
          borderColor: color,
          justifyContent: 'flex-end',
        }}
      >
        <View
          style={{
            height: h * 0.44,
            borderTopWidth: stroke,
            borderTopColor: color,
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              width: w * 0.42,
              height: stroke * 2.4,
              borderBottomLeftRadius: 3,
              borderBottomRightRadius: 3,
              borderWidth: stroke,
              borderTopWidth: 0,
              borderColor: color,
            }}
          />
        </View>
      </View>
    </View>
  );
};

const CloseIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.09);
  const length = size * 0.65;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          position: 'absolute',
          width: length,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: length,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          transform: [{ rotate: '-45deg' }],
        }}
      />
    </View>
  );
};

const ArrowBackIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.09);
  const arm = size * 0.32;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.62,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          marginLeft: size * 0.1,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: size * 0.16,
          width: arm,
          height: arm,
          borderLeftWidth: stroke,
          borderTopWidth: stroke,
          borderColor: color,
          borderTopLeftRadius: 1,
          transform: [{ rotate: '-45deg' }],
        }}
      />
    </View>
  );
};

const ArrowForwardIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.09);
  const arm = size * 0.32;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.62,
          height: stroke,
          backgroundColor: color,
          borderRadius: stroke / 2,
          marginRight: size * 0.1,
        }}
      />
      <View
        style={{
          position: 'absolute',
          right: size * 0.16,
          width: arm,
          height: arm,
          borderRightWidth: stroke,
          borderTopWidth: stroke,
          borderColor: color,
          borderTopRightRadius: 1,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
};

const ArrowUpIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.09);
  const arm = size * 0.32;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: stroke,
          height: size * 0.62,
          backgroundColor: color,
          borderRadius: stroke / 2,
          marginTop: size * 0.1,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.16,
          width: arm,
          height: arm,
          borderLeftWidth: stroke,
          borderTopWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
};

const ArrowDownIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.09);
  const arm = size * 0.32;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: stroke,
          height: size * 0.62,
          backgroundColor: color,
          borderRadius: stroke / 2,
          marginBottom: size * 0.1,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.16,
          width: arm,
          height: arm,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
};

const ChevronRightIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.1);
  const arm = size * 0.34;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: arm,
          height: arm,
          borderRightWidth: stroke,
          borderTopWidth: stroke,
          borderColor: color,
          borderTopRightRadius: 2,
          transform: [{ rotate: '45deg' }],
          marginRight: size * 0.08,
        }}
      />
    </View>
  );
};

const SendIcon = ({ size, color }: { size: number; color: string }) => {
  const arm = size * 0.38;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 0,
          height: 0,
          borderStyle: 'solid',
          borderTopWidth: arm,
          borderRightWidth: 0,
          borderBottomWidth: arm,
          borderLeftWidth: arm * 1.5,
          borderTopColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: 'transparent',
          borderLeftColor: color,
          marginLeft: size * 0.08,
        }}
      />
    </View>
  );
};

const EditIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.2,
          height: size * 0.58,
          borderRadius: 2,
          borderWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
          alignItems: 'center',
          justifyContent: 'flex-start',
        }}
      >
        <View style={{ width: '100%', height: size * 0.1, borderBottomWidth: stroke, borderColor: color }} />
      </View>
    </View>
  );
};

const TuneIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  const knob = size * 0.22;
  return (
    <View style={{ width: size, height: size, justifyContent: 'space-around', paddingVertical: size * 0.15 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', width: size }}>
        <View style={{ flex: 1, height: stroke, backgroundColor: color }} />
        <View style={{ width: knob, height: knob, borderRadius: knob / 2, backgroundColor: color, marginHorizontal: 2 }} />
        <View style={{ width: size * 0.2, height: stroke, backgroundColor: color }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', width: size }}>
        <View style={{ width: size * 0.25, height: stroke, backgroundColor: color }} />
        <View style={{ width: knob, height: knob, borderRadius: knob / 2, backgroundColor: color, marginHorizontal: 2 }} />
        <View style={{ flex: 1, height: stroke, backgroundColor: color }} />
      </View>
    </View>
  );
};

const AddIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.09);
  const len = size * 0.65;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: len, height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
      <View style={{ position: 'absolute', width: stroke, height: len, backgroundColor: color, borderRadius: stroke / 2 }} />
    </View>
  );
};

const CheckIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.09);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.5,
          height: size * 0.28,
          borderLeftWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderRadius: 1,
          transform: [{ rotate: '-45deg' }],
          marginBottom: size * 0.08,
        }}
      />
    </View>
  );
};

const CheckCircleIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: stroke,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: size * 0.42,
          height: size * 0.24,
          borderLeftWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderRadius: 1,
          transform: [{ rotate: '-45deg' }],
          marginBottom: size * 0.06,
        }}
      />
    </View>
  );
};

const AttachIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.36,
          height: size * 0.65,
          borderRadius: size * 0.18,
          borderWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
          justifyContent: 'flex-start',
          alignItems: 'center',
          paddingTop: 2,
        }}
      >
        <View
          style={{
            width: size * 0.18,
            height: size * 0.32,
            borderRadius: size * 0.09,
            borderWidth: stroke,
            borderBottomWidth: 0,
            borderColor: color,
          }}
        />
      </View>
    </View>
  );
};

const PersonIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  const headSize = size * 0.36;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: headSize,
          height: headSize,
          borderRadius: headSize / 2,
          borderWidth: stroke,
          borderColor: color,
        }}
      />
      <View
        style={{
          width: size * 0.72,
          height: size * 0.32,
          borderTopLeftRadius: size * 0.36,
          borderTopRightRadius: size * 0.36,
          borderWidth: stroke,
          borderBottomWidth: 0,
          borderColor: color,
          marginTop: 2,
        }}
      />
    </View>
  );
};

const CodeIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  const arm = size * 0.22;
  return (
    <View style={{ width: size, height: size, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      <View style={{ width: arm, height: arm, borderLeftWidth: stroke, borderBottomWidth: stroke, borderColor: color, transform: [{ rotate: '45deg' }] }} />
      <View style={{ width: arm * 1.5, height: stroke, backgroundColor: color, transform: [{ rotate: '-65deg' }] }} />
      <View style={{ width: arm, height: arm, borderRightWidth: stroke, borderTopWidth: stroke, borderColor: color, transform: [{ rotate: '45deg' }] }} />
    </View>
  );
};

const ErrorIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: stroke,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View style={{ width: stroke, height: size * 0.32, backgroundColor: color, borderRadius: stroke / 2 }} />
      <View style={{ width: stroke, height: stroke, backgroundColor: color, borderRadius: stroke / 2, marginTop: 2 }} />
    </View>
  );
};

const InfoIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: stroke,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View style={{ width: stroke, height: stroke, backgroundColor: color, borderRadius: stroke / 2, marginBottom: 2 }} />
      <View style={{ width: stroke, height: size * 0.32, backgroundColor: color, borderRadius: stroke / 2 }} />
    </View>
  );
};

const PendingIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: stroke,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View style={{ position: 'absolute', width: stroke, height: size * 0.3, backgroundColor: color, top: size * 0.2 }} />
      <View style={{ position: 'absolute', width: size * 0.24, height: stroke, backgroundColor: color, right: size * 0.25 }} />
    </View>
  );
};

const StarIcon = ({ size, color, filled }: { size: number; color: string; filled: boolean }) => {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.9, color, textAlign: 'center', lineHeight: size }}>
        {filled ? '★' : '☆'}
      </Text>
    </View>
  );
};

const PlayIcon = ({ size, color }: { size: number; color: string }) => {
  const half = size * 0.34;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 0,
          height: 0,
          borderStyle: 'solid',
          borderTopWidth: half,
          borderBottomWidth: half,
          borderLeftWidth: half * 1.6,
          borderTopColor: 'transparent',
          borderBottomColor: 'transparent',
          borderLeftColor: color,
          marginLeft: size * 0.08,
        }}
      />
    </View>
  );
};

const AddCommentIcon = ({ size, color }: { size: number; color: string }) => {
  const stroke = Math.max(1.5, size * 0.08);
  const w = size * 0.82;
  const h = size * 0.64;
  const plus = size * 0.28;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: w,
          height: h,
          borderRadius: size * 0.16,
          borderWidth: stroke,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        <View style={{ width: plus, height: stroke, backgroundColor: color, borderRadius: stroke / 2 }} />
        <View
          style={{
            position: 'absolute',
            width: stroke,
            height: plus,
            backgroundColor: color,
            borderRadius: stroke / 2,
          }}
        />
        <View
          style={{
            position: 'absolute',
            bottom: -stroke * 2.2,
            left: size * 0.1,
            width: 0,
            height: 0,
            borderTopWidth: size * 0.18,
            borderTopColor: color,
            borderRightWidth: size * 0.16,
            borderRightColor: 'transparent',
          }}
        />
      </View>
    </View>
  );
};

// -------------------------------------------------------------
// FeeddoIcon Main Component
// -------------------------------------------------------------

export const FeeddoIcon: React.FC<FeeddoIconProps> = ({
  name,
  size = 20,
  color = '#FFFFFF',
}) => {
  switch (name) {
    case 'notifications':
      return <BellIcon size={size} color={color} />;
    case 'chat':
      return <ChatIcon size={size} color={color} />;
    case 'lightbulb':
      return <LightbulbIcon size={size} color={color} />;
    case 'ticket':
      return <TicketIcon size={size} color={color} />;
    case 'bug':
      return <BugIcon size={size} color={color} />;
    case 'inbox':
      return <InboxIcon size={size} color={color} />;
    case 'close':
      return <CloseIcon size={size} color={color} />;
    case 'arrow_back':
      return <ArrowBackIcon size={size} color={color} />;
    case 'arrow_forward':
      return <ArrowForwardIcon size={size} color={color} />;
    case 'arrow_up':
      return <ArrowUpIcon size={size} color={color} />;
    case 'arrow_down':
      return <ArrowDownIcon size={size} color={color} />;
    case 'chevron_right':
      return <ChevronRightIcon size={size} color={color} />;
    case 'send':
      return <SendIcon size={size} color={color} />;
    case 'edit':
      return <EditIcon size={size} color={color} />;
    case 'tune':
      return <TuneIcon size={size} color={color} />;
    case 'add':
      return <AddIcon size={size} color={color} />;
    case 'check':
      return <CheckIcon size={size} color={color} />;
    case 'check_circle':
      return <CheckCircleIcon size={size} color={color} />;
    case 'attach':
      return <AttachIcon size={size} color={color} />;
    case 'person':
      return <PersonIcon size={size} color={color} />;
    case 'code':
      return <CodeIcon size={size} color={color} />;
    case 'error':
      return <ErrorIcon size={size} color={color} />;
    case 'info':
      return <InfoIcon size={size} color={color} />;
    case 'pending':
      return <PendingIcon size={size} color={color} />;
    case 'star':
      return <StarIcon size={size} color={color} filled={true} />;
    case 'star_border':
      return <StarIcon size={size} color={color} filled={false} />;
    case 'play':
      return <PlayIcon size={size} color={color} />;
    case 'add_comment':
      return <AddCommentIcon size={size} color={color} />;
    default:
      return <View style={{ width: size, height: size }} />;
  }
};
