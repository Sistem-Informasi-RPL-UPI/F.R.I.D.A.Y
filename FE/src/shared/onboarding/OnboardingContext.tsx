import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router';
import {
  getOnboardingStepsForRole,
  resolveOnboardingRoleGroup,
  type OnboardingStep,
  type OnboardingUser,
} from './tourSteps';
import { getPageTourConfig } from './pageTours';
import { OnboardingTourOverlay } from './OnboardingTourOverlay';

const STORAGE_PREFIX = 'sippp_onboarding_seen_v1';

export type OnboardingTourMode = 'page' | 'portal';

export function getOnboardingStorageKey(user: OnboardingUser): string {
  const group = resolveOnboardingRoleGroup(user.role);
  return `${STORAGE_PREFIX}:${user.id}:${group}`;
}

export function hasSeenOnboarding(user: OnboardingUser): boolean {
  try {
    return window.localStorage.getItem(getOnboardingStorageKey(user)) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingSeen(user: OnboardingUser): void {
  try {
    window.localStorage.setItem(getOnboardingStorageKey(user), '1');
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export interface OnboardingContextValue {
  isOpen: boolean;
  stepIndex: number;
  steps: OnboardingStep[];
  tourMode: OnboardingTourMode;
  hasPageTour: boolean;
  pageLabel: string | null;
  openTour: (preferredMode?: OnboardingTourMode) => void;
  setTourMode: (mode: OnboardingTourMode) => void;
  closeTour: (markSeen?: boolean) => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (index: number) => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export interface OnboardingProviderProps {
  user: OnboardingUser | null | undefined;
  blocked?: boolean;
  children: ReactNode;
}

export function OnboardingProvider({
  user,
  blocked = false,
  children,
}: OnboardingProviderProps) {
  const location = useLocation();
  const portalSteps = useMemo(
    () => getOnboardingStepsForRole(user?.role),
    [user?.role],
  );
  const pageConfig = useMemo(
    () => getPageTourConfig(location.pathname),
    [location.pathname],
  );
  const hasPageTour = Boolean(pageConfig && pageConfig.steps.length > 0);

  const storageKey = user ? getOnboardingStorageKey(user) : '';
  const [manualState, setManualState] = useState<{
    key: string;
    mode: 'open' | 'closed';
  } | null>(null);
  const [requestedMode, setRequestedMode] =
    useState<OnboardingTourMode>('portal');
  const [stepIndex, setStepIndex] = useState(0);

  const shouldAutoOpen = Boolean(
    user &&
      !blocked &&
      user.profile_completed_at !== null &&
      !hasSeenOnboarding(user),
  );

  const activeManualMode =
    manualState && manualState.key === storageKey ? manualState.mode : null;

  const isOpen =
    !blocked &&
    (activeManualMode === 'open' ||
      (activeManualMode === null && shouldAutoOpen));

  const effectiveMode: OnboardingTourMode =
    requestedMode === 'page' && hasPageTour ? 'page' : 'portal';

  const steps =
    effectiveMode === 'page' && pageConfig ? pageConfig.steps : portalSteps;

  const safeStepIndex = Math.min(stepIndex, Math.max(0, steps.length - 1));

  const openTour = useCallback(
    (preferredMode?: OnboardingTourMode) => {
      const nextMode: OnboardingTourMode =
        preferredMode ?? (hasPageTour ? 'page' : 'portal');
      setRequestedMode(nextMode);
      setStepIndex(0);
      setManualState({ key: storageKey, mode: 'open' });
    },
    [hasPageTour, storageKey],
  );

  const setTourMode = useCallback(
    (mode: OnboardingTourMode) => {
      setRequestedMode(mode === 'page' && !hasPageTour ? 'portal' : mode);
      setStepIndex(0);
    },
    [hasPageTour],
  );

  const closeTour = useCallback(
    (markSeen = true) => {
      if (markSeen && user) {
        markOnboardingSeen(user);
      }
      setManualState({ key: storageKey, mode: 'closed' });
    },
    [storageKey, user],
  );

  const nextStep = useCallback(() => {
    setStepIndex((prev) => {
      if (prev >= steps.length - 1) {
        if (user) markOnboardingSeen(user);
        setManualState({ key: storageKey, mode: 'closed' });
        return 0;
      }
      return prev + 1;
    });
  }, [steps.length, storageKey, user]);

  const prevStep = useCallback(() => {
    setStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const goToStep = useCallback(
    (index: number) => {
      setStepIndex(Math.max(0, Math.min(steps.length - 1, index)));
    },
    [steps.length],
  );

  const value = useMemo<OnboardingContextValue>(
    () => ({
      isOpen,
      stepIndex: safeStepIndex,
      steps,
      tourMode: effectiveMode,
      hasPageTour,
      pageLabel: pageConfig?.pageLabel ?? null,
      openTour,
      setTourMode,
      closeTour,
      nextStep,
      prevStep,
      goToStep,
    }),
    [
      isOpen,
      safeStepIndex,
      steps,
      effectiveMode,
      hasPageTour,
      pageConfig?.pageLabel,
      openTour,
      setTourMode,
      closeTour,
      nextStep,
      prevStep,
      goToStep,
    ],
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
      {isOpen && steps.length > 0 ? (
        <OnboardingTourOverlay
          steps={steps}
          stepIndex={safeStepIndex}
          tourMode={effectiveMode}
          hasPageTour={hasPageTour}
          pageLabel={pageConfig?.pageLabel ?? null}
          onChangeMode={setTourMode}
          onNext={nextStep}
          onPrev={prevStep}
          onClose={() => closeTour(true)}
          onGoToStep={goToStep}
        />
      ) : null}
    </OnboardingContext.Provider>
  );
}

export function useOnboardingTour(): OnboardingContextValue | null {
  return useContext(OnboardingContext);
}
