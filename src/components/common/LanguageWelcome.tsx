import React, { useState } from 'react';
import { Globe2, Languages } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';
import { LanguageWelcomeContext } from './useLanguageWelcome';

const LANGUAGE_CHOICE_KEY = 'sasyashield-language-choice';

type SavedLanguageChoice = 'en' | 'other' | 'dismissed';

function readSavedChoice(): SavedLanguageChoice | null {
  try {
    const choice = window.localStorage.getItem(LANGUAGE_CHOICE_KEY);
    if (choice === 'kn') return 'other';
    return choice === 'en' || choice === 'other' || choice === 'dismissed' ? choice : null;
  } catch (error) {
    console.warn('[LanguageWelcome] Unable to read language choice:', error);
    return null;
  }
}

export const LanguageWelcomeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(() => readSavedChoice() === null);
  const [showInstructions, setShowInstructions] = useState(false);

  const saveChoice = (choice: SavedLanguageChoice) => {
    try {
      window.localStorage.setItem(LANGUAGE_CHOICE_KEY, choice);
    } catch (error) {
      console.warn('[LanguageWelcome] Unable to save language choice:', error);
    }
  };

  const closeWelcome = () => {
    if (readSavedChoice() === null) saveChoice('dismissed');
    setShowInstructions(false);
    setIsOpen(false);
  };

  const openLanguageWelcome = () => {
    setShowInstructions(false);
    setIsOpen(true);
  };

  const continueInEnglish = () => {
    saveChoice('en');
    setIsOpen(false);
  };

  const showTranslationInstructions = () => {
    saveChoice('other');
    setShowInstructions(true);
  };

  const contextValue = { openLanguageWelcome };

  return (
    <LanguageWelcomeContext.Provider value={contextValue}>
      {children}
      <Modal
        isOpen={isOpen}
        onClose={closeWelcome}
        title={showInstructions ? 'Translate SasyaShield using your browser' : 'Choose Your Preferred Language'}
        maxWidth="md"
      >
        {showInstructions ? (
          <div className="space-y-5">
            <p className="text-sm leading-relaxed text-slate-600">
              To view SasyaShield in another language, open your browser&apos;s Translate option and choose a language
              available in its translation menu.
            </p>
            <p className="text-xs leading-relaxed text-slate-500">
              Depending on your browser, options may include Kannada, Hindi, Malayalam, Tamil, Telugu, Bengali, and
              other languages. Availability varies by browser.
            </p>

            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <section>
                <h4 className="text-sm font-bold text-slate-900">For Android Chrome</h4>
                <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-slate-600">
                  <li>Open the three-dot browser menu.</li>
                  <li>Select Translate.</li>
                  <li>Choose the preferred language.</li>
                </ol>
              </section>
              <section>
                <h4 className="text-sm font-bold text-slate-900">For desktop Chrome</h4>
                <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-slate-600">
                  <li>Open the browser menu or right-click the webpage.</li>
                  <li>Select Translate.</li>
                  <li>Choose the preferred language.</li>
                </ol>
              </section>
              <section>
                <h4 className="text-sm font-bold text-slate-900">For other browsers</h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Look for a Translate Page option in your browser&apos;s menu.
                </p>
              </section>
            </div>

            <p className="text-xs leading-relaxed text-slate-500">
              Translation options and availability vary by browser. SasyaShield does not translate the page
              automatically.
            </p>

            <div className="flex flex-col-reverse justify-between gap-2 sm:flex-row">
              <Button variant="outline" onClick={() => setShowInstructions(false)}>
                Back
              </Button>
              <Button variant="primary" onClick={() => setIsOpen(false)}>
                Continue
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm leading-relaxed text-slate-600">
              Welcome to SasyaShield! Choose how you would like to experience the application.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2 text-emerald-800">
                  <Languages className="h-5 w-5" aria-hidden="true" />
                  <h4 className="font-bold">English</h4>
                </div>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                  Continue using SasyaShield in its original English interface.
                </p>
                <Button className="mt-4 w-full" variant="primary" onClick={continueInEnglish}>
                  Continue in English
                </Button>
              </section>

              <section className="flex flex-col rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="flex items-center gap-2 text-emerald-800">
                  <Globe2 className="h-5 w-5" aria-hidden="true" />
                  <h4 className="font-bold">Other Languages</h4>
                </div>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
                  Prefer another language? Use your browser&apos;s built-in translation feature to translate SasyaShield
                  into your preferred language.
                </p>
                <Button className="mt-4 w-full" variant="secondary" onClick={showTranslationInstructions}>
                  How to Translate
                </Button>
              </section>
            </div>
          </div>
        )}
      </Modal>
    </LanguageWelcomeContext.Provider>
  );
};
