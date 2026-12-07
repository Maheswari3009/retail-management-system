import { useState, useEffect, useCallback } from 'react';
import { voiceAlertEngine } from '../utils/voiceAlert';

export const useVoiceAlert = () => {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(voiceAlertEngine.isMuted);
  const [autoAnnounce, setAutoAnnounce] = useState(() => {
    return localStorage.getItem('aura_voice_auto') === 'true';
  });

  useEffect(() => {
    const unsubscribe = voiceAlertEngine.subscribe((state) => {
      setIsSpeaking(state.isSpeaking);
      setIsMuted(state.isMuted);
    });
    return () => {
      unsubscribe();
      voiceAlertEngine.stop();
    };
  }, []);

  const toggleMute = useCallback(() => {
    const nextMuted = voiceAlertEngine.toggleMute();
    setIsMuted(nextMuted);
  }, []);

  const toggleAutoAnnounce = useCallback(() => {
    setAutoAnnounce(prev => {
      const next = !prev;
      localStorage.setItem('aura_voice_auto', next ? 'true' : 'false');
      return next;
    });
  }, []);

  const stop = useCallback(() => {
    voiceAlertEngine.stop();
  }, []);

  const speakNotification = useCallback((notif, branchName) => {
    voiceAlertEngine.speakNotification(notif, branchName);
  }, []);

  const speakProductAlert = useCallback((product, branchName) => {
    voiceAlertEngine.speakProductAlert(product, branchName);
  }, []);

  const speakAllAlerts = useCallback((alerts, branchName, isAllBranches) => {
    voiceAlertEngine.speakAllAlerts(alerts, branchName, isAllBranches);
  }, []);

  const testVoice = useCallback((branchName = 'Main Branch') => {
    voiceAlertEngine.speak(`Voice alert test successful for ${branchName}. System audio and voice synthesis are active.`, true);
  }, []);

  return {
    isSpeaking,
    isMuted,
    autoAnnounce,
    toggleMute,
    toggleAutoAnnounce,
    stop,
    speakNotification,
    speakProductAlert,
    speakAllAlerts,
    testVoice
  };
};
