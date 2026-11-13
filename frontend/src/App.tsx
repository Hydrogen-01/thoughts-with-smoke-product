import { useState } from 'react';
import {
  Sparkles,
  BookOpen,
  CheckCircle2,
  Trash2,
  Pin,
  Archive,
  Tag,
  Folder,
  Search,
  Plus,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { useTheme } from '@/components/theme/theme-provider';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

export default function App() {
  const { resolvedTheme, theme } = useTheme();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [demoInput, setDemoInput] = useState('An architectural reflection on knowledge systems');
  const [demoError, setDemoError] = useState(false);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-200">
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {/* Brand Logo Symbol */}
            <div className="w-9 h-9 rounded-lg bg-brand-charcoal dark:bg-card border border-border flex items-center justify-center shadow-sm">
              <span className="text-brand-orange font-bold text-lg font-serif">S</span>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-serif font-semibold text-base sm:text-lg tracking-tight">
                  Thoughts with Smoke
                </span>
                <span className="text-[10px] uppercase font-mono tracking-wider px-1.5 py-0.5 rounded bg-brand-orange/10 text-brand-orange border border-brand-orange/20 font-medium">
                  Track A MVP
                </span>
              </div>
              <p className="text-xs text-muted-foreground hidden sm:block">
                Where Thoughts Take Shape.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3">
            <Badge variant="brand" className="hidden md:inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              <span>Foundation Verified</span>
            </Badge>

            <Tooltip>
              <TooltipTrigger asChild>
                <div className="px-2.5 py-1 rounded-md text-xs font-mono bg-muted text-muted-foreground border border-border">
                  Theme: {theme} ({resolvedTheme})
                </div>
              </TooltipTrigger>
              <TooltipContent>Active theme resolution</TooltipContent>
            </Tooltip>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
        {/* Editorial Hero Intro */}
        <section className="space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-brand-orange/10 text-brand-orange border border-brand-orange/20">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Task A.1 — Design System & Foundational UI Primitives</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-serif font-bold tracking-tight text-foreground leading-[1.15]">
            Where Thoughts Take Shape.
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed">
            A calm, quiet space for thoughts and knowledge. Built with React, TypeScript, Vite,
            Tailwind CSS, and accessible Radix UI primitives.
          </p>
        </section>

        {/* Section 1: Official Brand Palette Verification */}
        <section className="space-y-4">
          <div className="border-b border-border pb-2 flex items-center justify-between">
            <h2 className="text-lg font-serif font-semibold tracking-tight">
              1. Approved Brand Palette
            </h2>
            <span className="text-xs text-muted-foreground font-mono">
              docs/UI_DESIGN_SYSTEM.md
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* Orange */}
            <div className="p-4 rounded-xl border border-border bg-card shadow-sm space-y-3">
              <div className="h-16 rounded-lg bg-brand-orange flex items-center justify-center text-white font-mono text-sm font-semibold shadow-inner">
                #F48037
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Brand Orange</p>
                <p className="text-xs text-muted-foreground">Primary accent, key interactions</p>
              </div>
            </div>

            {/* Light Background */}
            <div className="p-4 rounded-xl border border-border bg-card shadow-sm space-y-3">
              <div className="h-16 rounded-lg bg-brand-light border border-brand-grey/20 flex items-center justify-center text-brand-charcoal font-mono text-sm font-semibold shadow-inner">
                #F2F3F4
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Light Canvas</p>
                <p className="text-xs text-muted-foreground">Default light app background</p>
              </div>
            </div>

            {/* Grey */}
            <div className="p-4 rounded-xl border border-border bg-card shadow-sm space-y-3">
              <div className="h-16 rounded-lg bg-brand-grey flex items-center justify-center text-white font-mono text-sm font-semibold shadow-inner">
                #5E6064
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Slate Grey</p>
                <p className="text-xs text-muted-foreground">Secondary text, subdued borders</p>
              </div>
            </div>

            {/* Charcoal */}
            <div className="p-4 rounded-xl border border-border bg-card shadow-sm space-y-3">
              <div className="h-16 rounded-lg bg-brand-charcoal flex items-center justify-center text-brand-light font-mono text-sm font-semibold shadow-inner">
                #212121
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Deep Charcoal</p>
                <p className="text-xs text-muted-foreground">Primary text, dark mode canvas</p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Foundational Button Primitives */}
        <section className="space-y-4">
          <div className="border-b border-border pb-2 flex items-center justify-between">
            <h2 className="text-lg font-serif font-semibold tracking-tight">
              2. Button Primitives & Interactive States
            </h2>
            <span className="text-xs text-muted-foreground font-mono">
              src/components/ui/button.tsx
            </span>
          </div>

          <div className="p-6 rounded-xl border border-border bg-card shadow-sm space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <Button>
                <Plus className="w-4 h-4 mr-1.5" />
                Default (Orange Accent)
              </Button>

              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="subtle">Subtle Orange</Button>
              <Button variant="destructive">
                <Trash2 className="w-4 h-4 mr-1.5" />
                Destructive
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-border">
              <Button size="sm">Small</Button>
              <Button size="default">Default</Button>
              <Button size="lg">Large</Button>
              <Button size="icon" variant="outline" aria-label="Pin note">
                <Pin className="w-4 h-4" />
              </Button>
              <Button
                variant="default"
                isLoading={isLoadingDemo}
                onClick={() => {
                  setIsLoadingDemo(true);
                  setTimeout(() => setIsLoadingDemo(false), 1200);
                }}
              >
                {isLoadingDemo ? 'Saving...' : 'Click for Loading State'}
              </Button>
              <Button disabled>Disabled State</Button>
            </div>
          </div>
        </section>

        {/* Section 3: Form Controls (Input & Textarea) */}
        <section className="space-y-4">
          <div className="border-b border-border pb-2 flex items-center justify-between">
            <h2 className="text-lg font-serif font-semibold tracking-tight">
              3. Accessible Form Controls
            </h2>
            <span className="text-xs text-muted-foreground font-mono">
              src/components/ui/input.tsx & textarea.tsx
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 rounded-xl border border-border bg-card shadow-sm">
            <div className="space-y-3">
              <label htmlFor="note-title-input" className="text-sm font-medium text-foreground">
                Note Title Field
              </label>
              <div className="relative">
                <Input
                  id="note-title-input"
                  value={demoInput}
                  onChange={(e) => setDemoInput(e.target.value)}
                  placeholder="Enter a thought title..."
                  error={demoError}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Supports focus ring and error states</span>
                <button
                  type="button"
                  className="text-brand-orange hover:underline cursor-pointer"
                  onClick={() => setDemoError(!demoError)}
                >
                  Toggle Error State
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <label htmlFor="note-body-textarea" className="text-sm font-medium text-foreground">
                Note Content Editor Preview
              </label>
              <Textarea
                id="note-body-textarea"
                rows={3}
                placeholder="Where thoughts take shape. Write cleanly and calmly..."
                defaultValue="Thoughts with Smoke is engineered for fast, distraction-free capture. The design philosophy embraces generous whitespace and quiet typography."
              />
              <p className="text-xs text-muted-foreground">
                Keyboard accessible with responsive min-height.
              </p>
            </div>
          </div>
        </section>

        {/* Section 4: Badges, Overlays & Dialogs */}
        <section className="space-y-4">
          <div className="border-b border-border pb-2 flex items-center justify-between">
            <h2 className="text-lg font-serif font-semibold tracking-tight">
              4. Badges, Dialogs, Dropdowns & Tooltips
            </h2>
            <span className="text-xs text-muted-foreground font-mono">
              Radix Primitives + Tailwind
            </span>
          </div>

          <div className="p-6 rounded-xl border border-border bg-card shadow-sm space-y-6">
            {/* Badges showcase */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Badges & Categorization Chips
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="brand">
                  <Folder className="w-3 h-3 mr-1" />
                  Philosophy
                </Badge>
                <Badge variant="default">
                  <Pin className="w-3 h-3 mr-1" />
                  Pinned
                </Badge>
                <Badge variant="secondary">
                  <Archive className="w-3 h-3 mr-1" />
                  Archived
                </Badge>
                <Badge variant="grey">
                  <Tag className="w-3 h-3 mr-1" />
                  #architecture
                </Badge>
                <Badge variant="outline">Draft</Badge>
                <Badge variant="destructive">Trash</Badge>
              </div>
            </div>

            {/* Overlays: Dialog, Dropdown, Tooltip */}
            <div className="pt-4 border-t border-border flex flex-wrap items-center gap-4">
              {/* Accessible Radix Dialog */}
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <ExternalLink className="w-4 h-4 mr-1.5" />
                    Open Confirmation Dialog
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle className="font-serif">Confirm Action</DialogTitle>
                    <DialogDescription>
                      This dialog demonstrates Radix UI focus trap, ESC key dismissal, and animated
                      backdrop rendering aligned with the Thoughts with Smoke design system.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="py-2 text-sm text-muted-foreground">
                    Are you ready to verify Task A.1 foundation primitives?
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={() => setIsDialogOpen(false)}>
                      Confirm & Close
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* Accessible Dropdown Menu */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary">
                    Actions Dropdown
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-48">
                  <DropdownMenuLabel>Note Options</DropdownMenuLabel>
                  <DropdownMenuItem>
                    <Pin className="w-4 h-4 mr-2" />
                    Pin Note
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Archive className="w-4 h-4 mr-2" />
                    Archive Note
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Tag className="w-4 h-4 mr-2" />
                    Add Tag
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Move to Trash
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Accessible Tooltip */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Search hint">
                    <Search className="w-4 h-4 text-muted-foreground" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <span>Quick Search (Cmd + K)</span>
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        </section>

        {/* Section 5: Loading Skeletons */}
        <section className="space-y-4">
          <div className="border-b border-border pb-2 flex items-center justify-between">
            <h2 className="text-lg font-serif font-semibold tracking-tight">
              5. Loading Skeletons (Responsive Note Card Placeholders)
            </h2>
            <span className="text-xs text-muted-foreground font-mono">
              src/components/ui/skeleton.tsx
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="p-5 rounded-xl border border-border bg-card space-y-4 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-24 rounded-full" />
                  <Skeleton className="h-4 w-12" />
                </div>
                <Skeleton className="h-6 w-3/4" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <Skeleton className="h-4 w-16 rounded-full" />
                  <Skeleton className="h-4 w-14 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 6: Verification Checklist Status */}
        <section className="p-6 rounded-xl border border-brand-orange/30 bg-brand-orange/5 space-y-4">
          <div className="flex items-center space-x-2 text-brand-orange font-semibold">
            <CheckCircle2 className="w-5 h-5 text-brand-orange" />
            <h3 className="font-serif text-lg text-foreground">
              Task A.1 Foundation Verification Checklist
            </h3>
          </div>

          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-muted-foreground">
            <li className="flex items-center space-x-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-orange" />
              <span>React 18 + TypeScript + Vite architecture active</span>
            </li>
            <li className="flex items-center space-x-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-orange" />
              <span>Approved palette tokens (#F48037, #F2F3F4, #5E6064, #212121)</span>
            </li>
            <li className="flex items-center space-x-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-orange" />
              <span>Semantic Light and Dark themes with persistent theme toggle</span>
            </li>
            <li className="flex items-center space-x-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-orange" />
              <span>Accessible Radix primitives (Dialog, Dropdown, Tooltip, Slot)</span>
            </li>
            <li className="flex items-center space-x-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-orange" />
              <span>Keyboard accessible focus states with high contrast rings</span>
            </li>
            <li className="flex items-center space-x-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-orange" />
              <span>Zero business/API logic leak — pure UI foundation</span>
            </li>
          </ul>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-16 py-8 text-center text-xs text-muted-foreground">
        <p>Thoughts with Smoke — Where Thoughts Take Shape.</p>
        <p className="mt-1 font-mono text-[11px]">Track A Reference Product Foundation</p>
      </footer>
    </div>
  );
}

