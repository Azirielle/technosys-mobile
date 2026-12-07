// JobMediaSection: before/after photos and client sign-off on the mobile Job details screen.
import React, { useState } from 'react';
import { Image, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import RNModal from 'react-native-modal';
import { useT } from '../../lib/i18n';
import {
  addJobPhoto,
  isOfflineError,
  saveClientSignoff,
  type JobPhotoItem,
  type JobPhotoKind,
  type JobSignoffItem,
} from '../../lib/jobMedia';
import { Button, Card, Notice, SectionLabel, Segmented, Txt, appAlert, useTokens } from '../../ui';
import ClientSignoffModal from './ClientSignoffModal';

export default function JobMediaSection({
  jobId,
  jobStatus,
  photos,
  signoff,
  onReload,
}: {
  jobId: string;
  jobStatus: string | null;
  photos: JobPhotoItem[];
  signoff: JobSignoffItem | null;
  onReload: () => Promise<void>;
}) {
  const t = useT();
  const { c, radius } = useTokens();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [kind, setKind] = useState<JobPhotoKind>('before');
  const [uploading, setUploading] = useState(false);
  const [signoffOpen, setSignoffOpen] = useState(false);
  const [savingSignoff, setSavingSignoff] = useState(false);
  const [signoffError, setSignoffError] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const canAddPhoto = jobStatus !== 'cancelled';
  const canSignoff = jobStatus === 'completed' && !signoff;

  async function pickPhoto(source: 'camera' | 'library') {
    setMediaError(null);
    const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : { granted: true };
    if (!perm.granted) {
      appAlert(t('job.photos'), t('me.photoPermission'));
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85 };
    const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets[0]?.uri) return;
    const asset = res.assets[0];
    setUploading(true);
    try {
      await addJobPhoto(jobId, kind, { uri: asset.uri, width: asset.width, height: asset.height });
      setPickerOpen(false);
      await onReload();
    } catch (err) {
      setMediaError(isOfflineError(err) ? t('job.noSignal') : (err as Error).message || t('job.noSignal'));
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveSignoff(clientName: string, pngUri: string) {
    setSignoffError(null);
    setSavingSignoff(true);
    try {
      await saveClientSignoff(jobId, clientName, pngUri);
      setSignoffOpen(false);
      await onReload();
    } catch (err) {
      setSignoffError(isOfflineError(err) ? t('job.noSignal') : (err as Error).message || t('job.noSignal'));
    } finally {
      setSavingSignoff(false);
    }
  }

  const beforePhotos = photos.filter((p) => p.kind === 'before');
  const afterPhotos = photos.filter((p) => p.kind === 'after');

  return (
    <>
      <SectionLabel>{t('job.photos')}</SectionLabel>
      <Card style={{ gap: 12 }}>
        {mediaError && !pickerOpen && <Notice tone="error" text={mediaError} />}
        {photos.length === 0 ? (
          <Txt variant="body" color="ink2">{t('job.noPhotos')}</Txt>
        ) : (
          <View style={{ gap: 10 }}>
            {([
              ['before', beforePhotos],
              ['after', afterPhotos],
            ] as const).map(([k, list]) =>
              list.length > 0 ? (
                <View key={k} style={{ gap: 6 }}>
                  <Txt variant="label" color="ink2">{t(k === 'before' ? 'job.before' : 'job.after')} ({list.length})</Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {list.map((p) =>
                      p.url ? (
                        <Image
                          key={p.id}
                          source={{ uri: p.url }}
                          style={{ width: 88, height: 88, borderRadius: radius.control, backgroundColor: c.cardSoft }}
                          resizeMode="cover"
                        />
                      ) : null,
                    )}
                  </View>
                </View>
              ) : null,
            )}
          </View>
        )}
        {canAddPhoto && (
          <Button
            size="md"
            kind="secondary"
            icon="camera"
            label={t('job.addPhoto')}
            onPress={() => { setMediaError(null); setPickerOpen(true); }}
          />
        )}
      </Card>

      {(jobStatus === 'completed' || signoff !== null) && (
        <>
          <SectionLabel>{t('job.clientSignoff')}</SectionLabel>
          <Card style={{ gap: 10 }}>
            {signoff ? (
              <>
                <Txt variant="body" style={{ fontWeight: '600' }}>{t('job.signedBy', { name: signoff.clientName })}</Txt>
                <Txt variant="caption" color="ink2">
                  {new Date(signoff.signedAt).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                </Txt>
                {signoff.url && (
                  <Image
                    source={{ uri: signoff.url }}
                    style={{ width: '100%', height: 120, borderRadius: radius.control, backgroundColor: '#FFFFFF' }}
                    resizeMode="contain"
                  />
                )}
              </>
            ) : (
              <>
                <Txt variant="body" color="ink2">{t('job.signoffPrompt')}</Txt>
                {canSignoff && (
                  <Button size="md" icon="edit-3" label={t('job.clientSignoff')} onPress={() => { setSignoffError(null); setSignoffOpen(true); }} />
                )}
              </>
            )}
          </Card>
        </>
      )}

      <RNModal
        isVisible={pickerOpen}
        useNativeDriver
        useNativeDriverForBackdrop
        hideModalContentWhileAnimating
        onBackdropPress={uploading ? undefined : () => setPickerOpen(false)}
        onBackButtonPress={uploading ? undefined : () => setPickerOpen(false)}
        style={{ margin: 20, justifyContent: 'center' }}
      >
        <View style={{ backgroundColor: c.card, borderRadius: radius.card, padding: 20, gap: 12 }}>
          <Txt variant="heading">{t('job.addPhoto')}</Txt>
          {mediaError && <Notice tone="error" text={mediaError} />}
          <Segmented
            label={t('job.photoKind')}
            value={kind}
            onChange={setKind}
            options={[
              { value: 'before', label: t('job.before') },
              { value: 'after', label: t('job.after') },
            ]}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button size="md" icon="camera" label={t('me.photoCamera')} onPress={() => pickPhoto('camera')} loading={uploading} />
            </View>
            <View style={{ flex: 1 }}>
              <Button size="md" kind="secondary" icon="image" label={t('me.photoLibrary')} onPress={() => pickPhoto('library')} disabled={uploading} />
            </View>
          </View>
          <Button size="md" kind="ghost" label={t('common.cancel')} onPress={() => setPickerOpen(false)} disabled={uploading} />
        </View>
      </RNModal>

      <ClientSignoffModal
        open={signoffOpen}
        busy={savingSignoff}
        error={signoffError}
        onClose={() => setSignoffOpen(false)}
        onSave={handleSaveSignoff}
      />
    </>
  );
}
