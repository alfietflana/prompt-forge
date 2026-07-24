import { useEffect, useState } from 'react';
import './app.css';
import { usePromptStore, draftTitle } from './store/usePromptStore';
import { isDraftEmpty } from './lib/compose';
import { confirm } from './hooks/useConfirm';
import { toast } from './hooks/useToast';
import { TopBar } from './components/TopBar';
import { Builder } from './components/Builder';
import { PreviewPane } from './components/PreviewPane';
import { Library } from './components/Library';
import { ImproveModal } from './components/ImproveModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Toasts } from './components/Toasts';

type MobileView = 'builder' | 'preview';

export default function App() {
  const view = usePromptStore((s) => s.view);
  const draft = usePromptStore((s) => s.draft);
  const newPrompt = usePromptStore((s) => s.newPrompt);
  const resetBuilder = usePromptStore((s) => s.resetBuilder);
  const saveCurrent = usePromptStore((s) => s.saveCurrent);
  const isDirtyFn = usePromptStore((s) => s.isDirty);

  const [improveOpen, setImproveOpen] = useState(false);
  const [mobileView, setMobileView] = useState<MobileView>('builder');

  const hasContent = () => !isDraftEmpty(usePromptStore.getState().draft);

  const handleSave = () => {
    if (isDraftEmpty(draft)) {
      toast('Add some content before saving');
      return;
    }
    const saved = saveCurrent();
    toast(`Saved “${draftTitle(saved)}”`, 'success');
  };

  const handleNew = async () => {
    if (isDirtyFn() && hasContent()) {
      const ok = await confirm({
        title: 'Start a new prompt?',
        message: 'You have unsaved changes. Starting fresh will clear the current builder.',
        confirmLabel: 'Start new',
        danger: true,
      });
      if (!ok) return;
    }
    newPrompt();
    setMobileView('builder');
    toast('New prompt started');
  };

  const handleReset = async () => {
    const ok = await confirm({
      title: 'Clear the builder?',
      message: 'This empties every field and variable in the current prompt. Saved prompts are not affected.',
      confirmLabel: 'Clear',
      danger: true,
    });
    if (ok) {
      resetBuilder();
      toast('Builder cleared');
    }
  };

  // Save shortcut (⌘/Ctrl + S).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (usePromptStore.getState().view === 'builder') handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Guard against losing substantial unsaved work on tab close/refresh.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const s = usePromptStore.getState();
      if (s.isDirty() && !isDraftEmpty(s.draft)) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  return (
    <div className="app">
      <TopBar
        onNew={handleNew}
        onSave={handleSave}
        onReset={handleReset}
        onImprove={() => setImproveOpen(true)}
      />

      {view === 'builder' ? (
        <>
          <div className="mobile-switch-bar">
            <div className="mobile-switch" role="tablist" aria-label="Panel">
              <button
                role="tab"
                aria-selected={mobileView === 'builder'}
                className={`tab ${mobileView === 'builder' ? 'is-active' : ''}`}
                onClick={() => setMobileView('builder')}
              >
                Builder
              </button>
              <button
                role="tab"
                aria-selected={mobileView === 'preview'}
                className={`tab ${mobileView === 'preview' ? 'is-active' : ''}`}
                onClick={() => setMobileView('preview')}
              >
                Preview
              </button>
            </div>
          </div>
          <div className="workspace" data-mobile-view={mobileView}>
            <section className="pane pane-builder" aria-label="Prompt builder">
              <Builder />
            </section>
            <section className="pane pane-preview" aria-label="Finished prompt and quality">
              <PreviewPane />
            </section>
          </div>
        </>
      ) : (
        <Library />
      )}

      {improveOpen && <ImproveModal onClose={() => setImproveOpen(false)} />}
      <ConfirmDialog />
      <Toasts />
    </div>
  );
}
