'use client';

import React, { useState, useRef, useEffect } from 'react';

export interface RepoItem {
  id: number;
  fullName: string;
  private: boolean;
  url?: string;
  description?: string | null;
  defaultBranch?: string;
}

interface RepoSelectDropdownProps {
  repos: RepoItem[];
  selectedRepo: string;
  onSelectRepo: (repoFullName: string, defaultBranch?: string) => void;
  disabled?: boolean;
  className?: string;
}

export default function RepoSelectDropdown({
  repos,
  selectedRepo,
  onSelectRepo,
  disabled = false,
  className = '',
}: RepoSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [customInput, setCustomInput] = useState('');
  const [isCustomMode, setIsCustomMode] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const filteredRepos = repos.filter(
    (r) =>
      r.fullName.toLowerCase().includes(searchTerm.toLowerCase().trim()) ||
      (r.description && r.description.toLowerCase().includes(searchTerm.toLowerCase().trim()))
  );

  const selectedItem = repos.find((r) => r.fullName.toLowerCase() === selectedRepo.toLowerCase());

  const handleSelect = (repo: RepoItem) => {
    onSelectRepo(repo.fullName, repo.defaultBranch || 'main');
    setIsOpen(false);
    setSearchTerm('');
    setIsCustomMode(false);
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (customInput.trim()) {
      onSelectRepo(customInput.trim());
      setIsOpen(false);
      setCustomInput('');
      setIsCustomMode(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Dropdown Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full h-10 bg-surface-container-high border border-outline hover:border-accent rounded-DEFAULT px-gutter-md flex items-center justify-between gap-gutter-sm transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary text-left"
      >
        <span className="flex items-center gap-gutter-sm min-w-0 flex-1">
          <span
            className="material-symbols-outlined text-body-md text-on-surface-variant shrink-0"
            aria-hidden="true"
          >
            folder_open
          </span>
          <span className="font-body text-body-md text-on-surface truncate">
            {selectedRepo || 'Select repository…'}
          </span>
          {selectedItem && (
            <span className="font-label text-label-sm bg-surface-container border border-outline text-on-surface-variant rounded-sm px-gutter-sm py-0.5 shrink-0">
              {selectedItem.private ? 'Private' : 'Public'}
            </span>
          )}
        </span>

        <span
          className={`material-symbols-outlined text-body-md text-on-surface-variant shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-accent' : ''
          }`}
          aria-hidden="true"
        >
          expand_more
        </span>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          role="listbox"
          aria-label="Target repositories"
          className="absolute z-50 left-0 right-0 top-full mt-1.5 rounded-md bg-surface-container border border-outline shadow-xl overflow-hidden animate-fade-rise-in max-h-96 flex flex-col"
        >
          {/* Search Input */}
          <div className="p-2.5 border-b border-outline bg-surface-container-high">
            <div className="flex items-center gap-gutter-sm bg-surface-container border border-outline focus-within:border-primary rounded-DEFAULT px-2.5 py-1.5 transition-colors duration-state-change ease-state-change">
              <span
                className="material-symbols-outlined text-body-md text-on-surface-variant shrink-0"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="text"
                autoFocus
                aria-label="Search connected repositories"
                placeholder="Search connected repos…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-transparent border-0 p-0 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
              />
            </div>
          </div>

          {/* Repositories List */}
          <div className="overflow-y-auto flex-1 p-1.5 space-y-1">
            {filteredRepos.length > 0 ? (
              filteredRepos.map((repo) => {
                const isSelected = repo.fullName.toLowerCase() === selectedRepo.toLowerCase();
                return (
                  <button
                    key={repo.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(repo)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-DEFAULT text-left transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      isSelected
                        ? 'bg-primary-container text-on-primary-container'
                        : 'hover:bg-surface-container-high text-on-surface'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-gutter-sm">
                        <span className="truncate font-body text-label-lg text-on-surface">
                          {repo.fullName}
                        </span>
                        <span className="shrink-0 font-label text-label-sm bg-surface-container-high border border-outline text-on-surface-variant rounded-sm px-gutter-sm py-0.5">
                          {repo.private ? 'Private' : 'Public'}
                        </span>
                      </div>
                      {repo.description && (
                        <p className="font-body text-body-md text-on-surface-variant truncate">
                          {repo.description}
                        </p>
                      )}
                    </div>

                    {isSelected && (
                      <span
                        className="material-symbols-outlined text-body-md text-accent shrink-0"
                        aria-hidden="true"
                      >
                        check
                      </span>
                    )}
                  </button>
                );
              })
            ) : (
              <div className="py-6 text-center font-body text-body-md text-on-surface-variant">
                {repos.length === 0
                  ? 'No repositories found on connected GitHub.'
                  : 'No matching repositories found.'}
              </div>
            )}
          </div>

          {/* Custom Repo Footer */}
          <div className="p-2 border-t border-outline bg-surface-container-high">
            {isCustomMode ? (
              <form onSubmit={handleApplyCustom} className="space-y-2">
                <div className="flex items-center gap-gutter-sm">
                  <input
                    type="text"
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    placeholder="e.g. facebook/react"
                    aria-label="Custom repository owner slash repo"
                    className="flex-1 px-2.5 py-1.5 rounded-DEFAULT bg-surface-container border border-outline focus:border-primary font-code text-code-sm text-on-surface placeholder:text-on-surface-variant outline-none"
                  />
                  <button
                    type="submit"
                    className="dash-btn-primary px-3 py-1.5 rounded-DEFAULT font-body text-label-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    Set
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCustomMode(false)}
                  className="font-code text-code-sm text-on-surface-variant hover:text-on-surface hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
                >
                  Cancel custom input
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIsCustomMode(true);
                  setCustomInput(selectedRepo);
                }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-DEFAULT font-body text-label-md text-accent hover:bg-surface-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  add
                </span>
                <span>Specify custom repository (owner/repo)</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
