// ClientSignoffModal: client types their name and draws a finger signature after the job is done (Mobile ID-220).
import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, TextInput, View } from 'react-native';
import RNModal from 'react-native-modal';
import Svg, { Path } from 'react-native-svg';
import ViewShot from 'react-native-view-shot';
import { useT } from '../../lib/i18n';
import { Button, Notice, Txt, useTokens } from '../../ui';

type Point = { x: number; y: number };

function toSvgPath(points: Point[]): string {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} l 0.1 0.1`;
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

export default function ClientSignoffModal({
  open,
  busy,
  error,
  onClose,
  onSave,
}: {
  open: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (clientName: string, pngUri: string) => void;
}) {
  const t = useT();
  const { c, radius, fonts } = useTokens();
  const [name, setName] = useState('');
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const activeStroke = useRef<Point[]>([]);
  const shotRef = useRef<React.ComponentRef<typeof ViewShot>>(null);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const { locationX: x, locationY: y } = e.nativeEvent;
          activeStroke.current = [{ x, y }];
          setLocalError(null);
          setStrokes((prev) => [...prev, activeStroke.current]);
        },
        onPanResponderMove: (e) => {
          const { locationX: x, locationY: y } = e.nativeEvent;
          activeStroke.current = [...activeStroke.current, { x, y }];
          setStrokes((prev) => [...prev.slice(0, -1), activeStroke.current]);
        },
        onPanResponderRelease: () => {
          activeStroke.current = [];
        },
      }),
    [],
  );

  function clear() {
    setStrokes([]);
    setLocalError(null);
  }

  function close() {
    if (busy) return;
    setName('');
    setStrokes([]);
    setLocalError(null);
    onClose();
  }

  async function submit() {
    const clean = name.trim();
    if (clean.length < 2) return setLocalError(t('job.signoffNeedName'));
    if (strokes.length === 0) return setLocalError(t('job.signoffNeedSignature'));
    const uri = await shotRef.current?.capture?.();
    if (!uri) return setLocalError(t('job.signoffNeedSignature'));
    onSave(clean, uri);
  }

  const shownError = localError || error;

  return (
    <RNModal
      isVisible={open}
      useNativeDriver
      useNativeDriverForBackdrop
      hideModalContentWhileAnimating
      onBackdropPress={busy ? undefined : close}
      onBackButtonPress={busy ? undefined : close}
      style={{ margin: 18, justifyContent: 'center' }}
    >
      <View style={{ backgroundColor: c.card, borderRadius: radius.card, padding: 20, gap: 12 }}>
        <Txt variant="heading">{t('job.clientSignoff')}</Txt>
        <Txt variant="caption" color="ink2">{t('job.signoffHint')}</Txt>

        {shownError && <Notice tone="error" text={shownError} />}

        <View style={{ gap: 6 }}>
          <Txt variant="label">{t('job.clientName')}</Txt>
          <TextInput
            value={name}
            onChangeText={(v) => { setName(v); setLocalError(null); }}
            placeholder={t('job.clientNamePlaceholder')}
            placeholderTextColor={c.ink3}
            editable={!busy}
            style={{
              height: 46,
              paddingHorizontal: 14,
              borderRadius: radius.control,
              borderWidth: 1,
              borderColor: c.line,
              backgroundColor: c.card,
              color: c.ink,
              fontFamily: fonts.regular,
              fontSize: 15,
            }}
          />
        </View>

        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Txt variant="label">{t('job.signatureLabel')}</Txt>
            <Txt variant="caption" color="brand" onPress={busy ? undefined : clear}>{t('job.clear')}</Txt>
          </View>
          <ViewShot ref={shotRef} options={{ format: 'png', quality: 1 }}>
            <View
              {...panResponder.panHandlers}
              style={{
                height: 170,
                borderRadius: radius.control,
                borderWidth: 1,
                borderColor: c.line,
                backgroundColor: '#FFFFFF',
                overflow: 'hidden',
              }}
            >
              <Svg style={{ flex: 1 }}>
                {strokes.map((s, idx) => (
                  <Path
                    key={idx}
                    d={toSvgPath(s)}
                    stroke="#0F172A"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                ))}
              </Svg>
            </View>
          </ViewShot>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
          <View style={{ flex: 1 }}>
            <Button kind="secondary" size="md" label={t('common.cancel')} onPress={close} disabled={busy} />
          </View>
          <View style={{ flex: 1 }}>
            <Button size="md" label={t('job.saveSignoff')} onPress={submit} loading={busy} />
          </View>
        </View>
      </View>
    </RNModal>
  );
}
