// The signed-in app: four tabs (Home · Jobs · Inbox · Profile; DTR opens from Home) with the glass tab bar and Techy docked on top of
// every tab. Switching tabs is instant, like the phone's own apps (no fade): the tab bar's pill is the motion.
// All four tabs load at start so the first visit isn't slow.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { useT } from '../../lib/i18n';
import { countUnread, onInboxRead, watchInbox } from '../../lib/inbox';
import { getMyJobs, watchMyJobs } from '../../lib/jobs';
import { supabase } from '../../lib/supabase';
import { TabBar, TechyDock } from '../../ui';
import TechyChatLayer, { openTechyChat } from '../../components/assistant/TechyChatLayer';
import TechyTour from '../../components/tour/TechyTour';

const ICONS = { index: 'home', jobs: 'briefcase', inbox: 'inbox', profile: 'user' } as const;

export default function TabsLayout() {
  const t = useT();
  // The count on the Inbox tab: on start, when HR answers, and on every tab change (opening the Inbox marks items read)
  const [unread, setUnread] = useState(0);
  const recount = useCallback(() => { countUnread().then(setUnread).catch(() => {}); }, []);
  useEffect(() => { recount(); const stopWatch = watchInbox(recount), stopRead = onInboxRead(recount); return () => { stopWatch(); stopRead(); }; }, [recount]);
  // The tab on screen, for Techy's tour ("your turn: tap Jobs")
  const [tab, setTab] = useState('index');
  const tabNow = useRef('index');
  // Dot on Jobs: the office added or changed a job ("What changed") since you last opened the Jobs tab. Opening it clears the dot.
  const [jobsNew, setJobsNew] = useState(false);
  const checkJobs = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const key = `JOBS_SEEN_${user.id}`, latest = (await getMyJobs()).changes[0]?.at ?? '';
      if (tabNow.current === 'jobs') { if (latest) await AsyncStorage.setItem(key, latest); setJobsNew(false); return; }
      setJobsNew(latest > ((await AsyncStorage.getItem(key)) ?? ''));
    } catch { /* no signal: keep the dot as it was */ }
  }, []);
  useEffect(() => { checkJobs(); return watchMyJobs(checkJobs); }, [checkJobs]);
  const onTabState = useCallback((e: { data?: { state?: { index: number; routes: { name: string }[] } } }) => {
    recount();
    const s = e.data?.state;
    if (!s) return;
    const name = s.routes[s.index]?.name ?? 'index';
    if (name === 'jobs' || tabNow.current === 'jobs') { tabNow.current = name; checkJobs(); }
    tabNow.current = name;
    setTab(name);
  }, [recount, checkJobs]);

  return (
    <View style={{ flex: 1 }}>
      <TechyChatLayer>
      <Tabs
        screenOptions={{ headerShown: false, animation: 'none', lazy: false }}
        screenListeners={{ state: onTabState }}
        backBehavior="initialRoute"
        tabBar={(props) => <TabBar {...props} icons={ICONS} dots={{ inbox: unread > 0 ? t('tabs.inboxDot') : undefined, jobs: jobsNew ? t('tabs.jobsDot') : undefined }} />}
      >
        <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
        <Tabs.Screen name="jobs" options={{ title: t('tabs.jobs') }} />
        <Tabs.Screen name="inbox" options={{ title: t('home.inbox') }} />
        <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
      </Tabs>
      </TechyChatLayer>
      {/* Tapping Techy opens its chat: Techy itself does the opening (components/assistant/useTechyOpening.ts) */}
      <TechyDock onAsk={() => openTechyChat()} />
      <TechyTour tab={tab} />
    </View>
  );
}
