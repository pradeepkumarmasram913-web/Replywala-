import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AuthViews } from './components/AuthViews';
import {
  LEGAL_HASH_MAP,
  LegalModal,
  LegalSection,
  parseLegalSectionFromLocation,
} from './components/LegalModal';
import { AppShell } from './components/AppShell';
import { DashboardHome } from './components/DashboardHome';
import { ReplyGenerator } from './components/ReplyGenerator';
import { SpecializedModes } from './components/SpecializedModes';
import {
  ConversationPsychology,
  RelationshipProblemSolver,
} from './components/ProblemSolverAndPsychology';
import { ScreenshotAnalyzer } from './components/ScreenshotAnalyzer';
import { OccasionGiftPlanner } from './components/OccasionGiftPlanner';
import { StoryStatusStudio } from './components/StoryStatusStudio';
import { ReferAndEarnView } from './components/ReferAndEarn';
import { HistoryView, SavedRepliesView } from './components/HistoryAndSaved';
import { ProfileSettings } from './components/ProfileSettings';
import { AdminDashboard } from './components/AdminDashboard';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SubscriptionModal, SubscriptionPlansView } from './components/SubscriptionPlans';
import { AppView } from './types';

function ReplyWalaRouter() {
  const { isAuthenticated, authReady } = useAuth();
  const [view, setView] = useState<AppView>('landing');
  const [legalSection, setLegalSection] = useState<LegalSection | null>(() =>
    parseLegalSectionFromLocation()
  );

  const openLegal = (section: LegalSection) => {
    setLegalSection(section);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/${window.location.search}#${LEGAL_HASH_MAP[section]}`);
    }
  };

  const closeLegal = () => {
    setLegalSection(null);
    if (typeof window !== 'undefined' && parseLegalSectionFromLocation()) {
      window.history.replaceState(null, '', `/${window.location.search}`);
    }
  };

  useEffect(() => {
    const syncFromUrl = () => {
      const parsed = parseLegalSectionFromLocation();
      if (parsed) setLegalSection(parsed);
    };
    window.addEventListener('hashchange', syncFromUrl);
    window.addEventListener('popstate', syncFromUrl);
    return () => {
      window.removeEventListener('hashchange', syncFromUrl);
      window.removeEventListener('popstate', syncFromUrl);
    };
  }, []);
  const [screenshotTranscript, setScreenshotTranscript] = useState('');
  const [psychologyPrefill, setPsychologyPrefill] = useState('');
  const [viewHistory, setViewHistory] = useState<AppView[]>([]);

  useEffect(() => {
    if (!authReady) return;
    if (isAuthenticated && (view === 'login' || view === 'signup')) {
      setView('dashboard');
      setViewHistory([]);
    } else if (
      !isAuthenticated &&
      view !== 'landing' &&
      view !== 'login' &&
      view !== 'signup'
    ) {
      setView('login');
      setViewHistory([]);
    }
  }, [authReady, isAuthenticated, view]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F7FF] dark:bg-[#0E0D16]">
        <Loader2 className="w-7 h-7 animate-spin text-[#6C4CF1]" />
      </div>
    );
  }

  const handleNavigate = (next: AppView) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (!isAuthenticated && next !== 'landing' && next !== 'login' && next !== 'signup') {
      setView('login');
      return;
    }
    if (next !== view) {
      setViewHistory((prev) => [...prev.slice(-19), view]);
      setView(next);
    }
  };

  const handleBack = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setViewHistory((prev) => {
      if (prev.length > 0) {
        const last = prev[prev.length - 1];
        if (!isAuthenticated && last !== 'landing' && last !== 'login' && last !== 'signup') {
          setView('landing');
        } else {
          setView(last);
        }
        return prev.slice(0, -1);
      }
      setView(isAuthenticated ? (view === 'dashboard' ? 'landing' : 'dashboard') : 'landing');
      return [];
    });
  };

  return (
    <>
      {view === 'landing' && (
        <LandingPage onNavigate={handleNavigate} onOpenLegal={openLegal} />
      )}

      {(view === 'login' || view === 'signup') && (
        <AuthViews
          mode={view}
          onNavigate={handleNavigate}
          onOpenLegal={(sec) => openLegal(sec)}
        />
      )}

      {isAuthenticated && view !== 'landing' && view !== 'login' && view !== 'signup' && (
        <AppShell
          currentView={view}
          onNavigate={handleNavigate}
          onBack={handleBack}
          canGoBack={view !== 'dashboard' || viewHistory.length > 0}
          onOpenLegal={openLegal}
          onImportToGenerator={(text) => {
            setScreenshotTranscript(text);
            handleNavigate('generator');
          }}
        >
          {view === 'dashboard' && (
            <DashboardHome
              onNavigate={handleNavigate}
              onImportToGenerator={(text) => {
                setScreenshotTranscript(text);
                handleNavigate('generator');
              }}
              onOpenPsychology={(prefill) => {
                setPsychologyPrefill(prefill);
                handleNavigate('psychology');
              }}
            />
          )}
          {view === 'generator' && (
            <ReplyGenerator initialText={screenshotTranscript} onNavigate={handleNavigate} />
          )}
          {view === 'romantic' && <SpecializedModes mode="romantic" />}
          {view === 'funny' && <SpecializedModes mode="funny" />}
          {view === 'compliment' && <SpecializedModes mode="compliment" />}
          {view === 'problem_solver' && <RelationshipProblemSolver />}
          {view === 'psychology' && <ConversationPsychology initialText={psychologyPrefill} />}
          {view === 'screenshot' && (
            <ScreenshotAnalyzer
              onSendToGenerator={(text) => {
                setScreenshotTranscript(text);
                handleNavigate('generator');
              }}
            />
          )}
          {view === 'planner' && <OccasionGiftPlanner />}
          {view === 'story' && <StoryStatusStudio />}
          {view === 'refer' && <ReferAndEarnView />}
          {view === 'plans' && <SubscriptionPlansView onOpenLegal={openLegal} />}
          {view === 'history' && (
            <HistoryView
              onReuseInStudio={(text) => {
                setScreenshotTranscript(text);
                handleNavigate('generator');
              }}
            />
          )}
          {view === 'saved' && <SavedRepliesView />}
          {view === 'profile' && (
            <ProfileSettings
              onNavigate={handleNavigate}
              onImportToGenerator={(text) => {
                setScreenshotTranscript(text);
                handleNavigate('generator');
              }}
            />
          )}
          {view === 'admin' && <AdminDashboard />}
        </AppShell>
      )}

      <SubscriptionModal onOpenLegal={openLegal} />
      <LegalModal
        section={legalSection}
        onClose={closeLegal}
        onChangeSection={openLegal}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ReplyWalaRouter />
        <OfflineIndicator />
      </AuthProvider>
    </ErrorBoundary>
  );
}
