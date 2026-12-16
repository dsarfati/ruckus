import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Button, InfoDialog, Panel, Score, Sticker} from './components';
import './library.css';

function Playground() {
  const [plays, setPlays] = useState(0);
  return <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
    <p className="text-xs font-bold tracking-[.14em] uppercase text-forest">Component playground · working draft</p>
    <h1 className="font-display mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Little pieces, ready to play.</h1>
    <p className="mt-4 max-w-2xl leading-relaxed text-ink">A visual harness for trying each real component on its own and seeing them work together.</p>
    <nav aria-label="Component examples" className="mt-5 flex flex-wrap gap-3 text-sm font-bold"><a href="#combined">Together</a><a href="#buttons">Buttons</a><a href="#panels">Panels</a><a href="#scores">Scores</a><a href="#stickers">Stickers</a><a href="#dialog">Dialog</a></nav>
    <section id="combined" className="mt-10"><h2 className="font-display mb-4 text-2xl font-bold">Together</h2><div className="grid gap-5 md:grid-cols-2">
      <Panel tone="butter"><p className="text-xs font-bold tracking-widest uppercase">Today’s game</p><h3 className="font-display mt-3 text-2xl font-bold">Ready for a little fun?</h3><p className="mt-2">A few friendly pieces, working together.</p><div className="mt-5 flex flex-wrap gap-3"><Button onClick={() => setPlays(count => count + 1)}>Let’s play →</Button><InfoDialog title="How to play">This dialog is a working example of the component library. Use Escape or the button to close it.</InfoDialog></div><p role="status" className="mt-4 text-sm">{plays ? `Button pressed ${plays} ${plays === 1 ? 'time' : 'times'}.` : 'A safe place to try the controls.'}</p></Panel>
      <Panel tone="lavender"><p className="text-xs font-bold tracking-widest uppercase">Your progress</p><h3 className="font-display mt-3 text-2xl font-bold">A little something to celebrate.</h3><div className="mt-5 flex items-center gap-5"><Score value={1250}/><Sticker label="Example standout-day sticker"/></div></Panel>
    </div></section>
    <div className="mt-10 grid gap-5 md:grid-cols-2">
      <Panel id="buttons"><h2 className="font-display text-xl font-bold">Buttons</h2><p className="mt-2">Primary, secondary, and disabled. Use Tab to see the focus state.</p><div className="mt-5 flex flex-wrap gap-3"><Button>Primary</Button><Button variant="secondary">Secondary</Button><Button disabled>Unavailable</Button></div></Panel>
      <Panel id="panels"><h2 className="font-display text-xl font-bold">Panels</h2><p className="mt-2">Three surfaces, sharing the same shape and depth.</p><div className="mt-5 grid gap-3"><Panel>Paper</Panel><Panel tone="butter">Butter</Panel><Panel tone="lavender">Lavender</Panel></div></Panel>
      <Panel id="scores"><h2 className="font-display text-xl font-bold">Score</h2><p className="mt-2">The label and units stay visible with the number.</p><div className="mt-5 flex flex-wrap gap-3"><Score value={0}/><Score label="Today’s score" value={1250}/></div></Panel>
      <Panel id="stickers"><h2 className="font-display text-xl font-bold">Sticker</h2><p className="mt-2">A provisional sticker in two sizes, with an accessible label.</p><div className="mt-5 flex items-center gap-5"><Sticker size="small"/><Sticker/></div></Panel>
      <Panel id="dialog"><h2 className="font-display text-xl font-bold">Dialog</h2><p className="mt-2">Try opening it, pressing Escape, and returning focus to its trigger.</p><div className="mt-5"><InfoDialog title="A little help">Here is a clear, friendly place to explain the next step.</InfoDialog></div></Panel>
    </div><p className="mt-9 text-sm leading-relaxed">Working components; final typefaces, sticker artwork, and motion details are still in review.</p>
  </main>;
}

createRoot(document.getElementById('root')!).render(<Playground />);
