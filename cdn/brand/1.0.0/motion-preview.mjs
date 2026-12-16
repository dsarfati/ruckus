// Replay the animations within the selected study, including its pseudo-elements.
document.querySelectorAll('.motion-card').forEach(card => {
  const button = card.querySelector('.motion-replay');
  const stage = card.querySelector('.motion-stage');
  button?.addEventListener('click', () => {
    stage?.getAnimations({ subtree: true }).forEach(animation => {
      animation.currentTime = 0;
      animation.play();
    });
  });
});

// Interactive review canvas: the content is illustrative, not live app state.
const flowHost = document.getElementById('app-workflows');
if (flowHost) {
  const head = (label = 'the daily play club', back = false) => `<div class="f-top"><span class="f-logo"><i>◒</i>${label}</span>${back ? '<span class="f-back">← Back</span>' : '<span class="f-back">☻ &nbsp; You</span>'}</div>`;
  const intro = (eyebrow, title, copy) => `<p class="f-kicker">${eyebrow}</p><h4 class="f-title">${title}</h4><p class="f-copy">${copy}</p>`;
  const card = (tone, body) => `<div class="f-card ${tone}">${body}</div>`;
  const actions = (primary, secondary = '') => `<div class="f-actions"><span class="f-button">${primary}</span>${secondary ? `<span class="f-button secondary">${secondary}</span>` : ''}</div>`;
  const calendar = () => `<div class="f-cal">${['✓','✿','–','✓','✿','✓','–','✓','✿','–','✓','✿','✓','✓','15','16','17','18','19','20','21','22','23','24','25','26','27','28','29','30'].map((x,i)=>`<span class="f-day ${x==='–'?'dim':i>13?'fut':''}">${x}</span>`).join('')}</div>`;
  const items = [
    {group:'GET STARTED',name:'Welcome',description:'Introduce the daily ritual and allow a guest to start without an account.',body:()=>head()+intro('A LITTLE PLAY, EVERY DAY','Come on in & play.','A fresh game each day, made for a little fun.')+`<div class="f-art yellow">◒</div>`+actions('Start playing','How it works')+`<p class="f-copy">Play as a guest. Save your progress later if you like.</p>`},
    {group:'DAILY PLAY',name:'Today · ready',description:'The home screen makes today’s game and available attempts easy to find; calendar is visible below.',body:()=>head()+intro('A LITTLE SOMETHING FOR YOU','Ready for a little fun?','A fresh game, just for today.')+card('yellow',`<p class="f-small">TODAY’S GAME</p><h4>Today’s game</h4><p>A little challenge awaits.</p><div class="f-statrow"><span><strong>2 of 3</strong><br>tries left</span><span><strong>1,250</strong><br>your best</span></div>${actions('Let’s play →','How to play')}`)+card('lav',`<h4>Your play calendar</h4><p>A little record of the days you played.</p>${calendar()}`)},
    {group:'DAILY PLAY',name:'How to play',description:'A game-specific explanation with plain language before the player starts an attempt.',body:()=>head('How to play',true)+intro('TODAY’S GAME','Here’s how to play.','A quick look before you begin.')+`<div class="f-art lav">◒</div>`+card('',`<h4>It’s easy to get started</h4><p>1. Follow the game’s simple instructions.</p><p>2. Play your best and earn points.</p><p>3. Finish to see your result.</p>`)+actions('I’m ready →','Back')},
    {group:'DAILY PLAY',name:'Loading',description:'Explain that today’s game is being prepared and offer a clear way back.',body:()=>head('Today’s game',true)+intro('JUST A MOMENT','Getting things ready.','Your game is on its way.')+`<div class="f-art yellow">◒</div>`+card('',`<h4>Loading your game…</h4><p>No attempt is used until the game is ready.</p>`)+actions('Back to home')},
    {group:'DAILY PLAY',name:'Game in progress',description:'A generic game frame illustrates readable score, exit, and a clear play area; each game will have its own mechanics.',body:()=>head('Today’s game',true)+`<div class="f-statrow" style="margin-top:20px"><span>SCORE<br><strong>850</strong></span><span>TIME<br><strong>00:42</strong></span></div><div class="f-art lav" style="height:300px">●</div><p class="f-copy">Game-specific instructions appear here.</p>`+actions('Pause')},
    {group:'DAILY PLAY',name:'Paused / exit',description:'Show a calm pause with a clear return path and explain the consequence before leaving an active attempt.',body:()=>head('Today’s game',true)+`<div class="f-art lav" style="height:150px">Ⅱ</div>`+card('',`<h4>Taking a little break?</h4><p>You can pick up where you left off, or return home.</p><p><strong>Leaving uses this attempt.</strong></p>${actions('Keep playing','Leave game')}`)},
    {group:'DAILY PLAY',name:'Game complete',description:'Celebrate finishing and show the score and next action without requiring a rank.',body:()=>head('Your result',true)+intro('ALL DONE','Nice work!','You finished today’s game.')+card('yellow',`<p>YOUR SCORE</p><div class="f-score">1,250</div><p>That’s your best today!</p>${actions('See the leaderboard','Back home')}`)},
    {group:'DAILY PLAY',name:'Saving your score',description:'Show that a completed result is being submitted. The score remains visible while the response is pending.',body:()=>head('Your result',true)+intro('ONE LITTLE MOMENT','Saving your score.','We’re sending your result now.')+card('yellow',`<p>YOUR SCORE</p><div class="f-score">1,250</div><p>Saving…</p>`)+`<p class="f-copy">Please keep this screen open for a moment.</p>`},
    {group:'DAILY PLAY',name:'Score needs retry',description:'Keep the result visible when submission fails, with a clear retry action; exact recovery behavior needs implementation.',body:()=>head('Your result',true)+intro('LET’S TRY AGAIN','We couldn’t save that yet.','Your score is still here. Check your connection and try again.')+card('yellow',`<p>YOUR SCORE</p><div class="f-score">1,250</div><p>Not saved yet</p>${actions('Try saving again')}`)},
    {group:'DAILY PLAY',name:'Sticker earned',description:'An optional standout-day celebration; exact achievements and ranking rules remain undecided.',body:()=>head('A little surprise',true)+intro('A STANDOUT DAY','Look what you earned!','A special sticker for your calendar.')+card('lav',`<div class="f-sticker">🌞</div><p style="text-align:center">A little reminder of a great day.</p>${actions('Add to calendar')}`)},
    {group:'DISCOVER & REMEMBER',name:'Leaderboard',description:'A friendly ranked list, with the player’s own position easy to find. Ranking and eligibility are illustrative.',body:()=>head('Leaderboard',true)+intro('TODAY’S GAME','A little friendly competition.','Today’s players, all in one place.')+card('',`<div class="f-line"><span>1 &nbsp; Player</span><strong>1,850</strong></div><div class="f-line"><span>2 &nbsp; Player</span><strong>1,500</strong></div><div class="f-line"><span>3 &nbsp; You</span><strong>1,250</strong></div><p>Scores shown are examples.</p>`)+actions('Back home')},
    {group:'DISCOVER & REMEMBER',name:'Calendar',description:'A monthly record of played and missed days, with stickers for standout results. Past games are view-only.',body:()=>head('Your calendar',true)+intro('YOUR PLAY HISTORY','Look at all that play.','A little reminder of your daily adventures.')+card('lav',`<h4>June 2026 &nbsp; ‹ &nbsp; ›</h4>${calendar()}<p>✓ Played &nbsp;&nbsp; – Missed &nbsp;&nbsp; ✿ Standout day</p>`)+actions('Back home')},
    {group:'DISCOVER & REMEMBER',name:'Calendar · new player',description:'A gentle empty history makes the first visit feel inviting rather than like a missed streak.',body:()=>head('Your calendar',true)+intro('YOUR PLAY HISTORY','Your story starts here.','As you play, your days will appear on this calendar.')+card('lav',`<h4>A fresh start</h4><div class="f-art" style="height:90px">◒</div><p>Every game is a little moment worth keeping.</p>${actions('Play today’s game')}`)},
    {group:'DISCOVER & REMEMBER',name:'Leaderboard · empty',description:'An inviting state for a new daily leaderboard before there are scores.',body:()=>head('Leaderboard',true)+intro('TODAY’S GAME','Be the first to play.','Today’s scores will appear here.')+card('sage',`<div class="f-sticker">☺</div><h4>A fresh board awaits.</h4><p>Play today’s game and see where you land.</p>${actions('Go to today’s game')}`)},
    {group:'DISCOVER & REMEMBER',name:'Past day details',description:'Tap a day to see what happened without reopening or replaying that game.',body:()=>head('Your calendar',true)+intro('MONDAY · JUNE 8','A day worth keeping.','A little look back at your game.')+card('lav',`<div class="f-sticker">✿</div><h4>Today’s game</h4><p>Your best score</p><div class="f-score">1,250</div><p>A special sticker for a standout day.</p>`)+actions('Back to calendar')},
    {group:'WHEN THINGS CHANGE',name:'No tries left',description:'Make the limit clear and focus on when the next game arrives, without offering past games as practice.',body:()=>head()+intro('TODAY’S GAME','All played out.','Thanks for playing today!')+card('yellow',`<h4>See you tomorrow.</h4><p>You’ve used today’s tries. A fresh game is on its way.</p><p><strong>Next game:</strong> reset time shown here</p>${actions('See your calendar')}`)},
    {group:'WHEN THINGS CHANGE',name:'Connection problem',description:'Explain the problem and offer retry and a safe way back. Do not make promises about whether an attempt was used.',body:()=>head('Today’s game',true)+intro('LET’S TRY AGAIN','That didn’t load.','Check your connection, then give it another try.')+card('',`<h4>We couldn’t open the game.</h4><p>Your available tries will appear when we reconnect.</p>${actions('Try again','Back home')}`)},
    {group:'PLAYER & SETTINGS',name:'Settings',description:'Simple, labeled preferences; exact options and persistence are proposals for the complete app.',body:()=>head('Settings',true)+intro('MAKE IT YOURS','Your settings.','A comfortable way to play.')+card('',`<div class="f-line"><span>Sound effects</span><strong>On</strong></div><div class="f-line"><span>Music</span><strong>Off</strong></div><div class="f-line"><span>Reduce motion</span><strong>Device setting</strong></div><div class="f-line"><span>Help & accessibility</span><strong>›</strong></div>`)+actions('Done')},
    {group:'PLAYER & SETTINGS',name:'Profile · optional',description:'A proposed account/profile screen for protecting progress; details and authentication are not yet decided.',body:()=>head('Your profile',true)+intro('YOUR LITTLE CORNER','Hello, player.','Your days of play, all in one place.')+card('sage',`<div class="f-sticker">☺</div><h4>Playing as a guest</h4><p>Explore an option to save your progress across devices.</p>${actions('Save my progress','Maybe later')}`)},
    {group:'PLAYER & SETTINGS',name:'Save progress · optional',description:'A proposed account entry flow; the identity provider and consent details are not yet selected.',body:()=>head('Save your progress',true)+intro('KEEP YOUR LITTLE WINS','Take your play with you.','Save your history so you can return on another device.')+card('',`<h4>Choose how to continue</h4><p>Account options and privacy details will be finalized later.</p>${actions('Continue to sign in','Not now')}`)},
    {group:'PLAYER & SETTINGS',name:'Sign in · optional',description:'A proposed sign-in screen; method, verification, and provider will depend on the account system.',body:()=>head('Sign in',true)+intro('WELCOME BACK','Good to see you.','Sign in to return to your saved play history.')+card('',`<p><strong>Email</strong></p><div class="f-line"><span>you@example.com</span></div><p>Your sign-in options will appear here.</p>${actions('Continue','Not now')}`)},
    {group:'PLAYER & SETTINGS',name:'Recover account · optional',description:'A proposed recovery state that helps a player find saved progress without losing their current guest session.',body:()=>head('Account help',true)+intro('LET’S FIND YOUR PROGRESS','Need a hand?','We’ll help you get back to your saved play history.')+card('',`<p>Enter the email you used to save your progress.</p><div class="f-line"><span>you@example.com</span></div>${actions('Continue','Back')}`)},
    {group:'PLAYER & SETTINGS',name:'Help & accessibility',description:'A clear path to instructions, accessibility preferences, contact help, and essential information.',body:()=>head('Help',true)+intro('WE’RE HERE FOR YOU','How can we help?','Find a little guidance or change how you play.')+card('',`<div class="f-line"><span>How daily games work</span><strong>›</strong></div><div class="f-line"><span>Accessibility</span><strong>›</strong></div><div class="f-line"><span>Contact support</span><strong>›</strong></div><div class="f-line"><span>Privacy & terms</span><strong>›</strong></div>`)+actions('Done')},
    {group:'PLAYER & SETTINGS',name:'Friends · optional',description:'A proposed lightweight social entry point; inviting, identity, and privacy requirements remain open.',body:()=>head('Friends',true)+intro('PLAY TOGETHER','A little more fun with friends.','See how friends are doing when you choose to connect.')+card('lav',`<h4>No friends added yet.</h4><p>Invite someone you know to join the fun.</p>${actions('Invite a friend')}`)+`<p class="f-copy">Social features and sharing details are still being explored.</p>`},
  ];
  const list = document.getElementById('flow-list');
  const screen = document.getElementById('flow-screen');
  const title = document.getElementById('flow-name');
  const description = document.getElementById('flow-description');
  const index = document.getElementById('flow-index');
  const kind = document.getElementById('flow-kind');
  const modes = [...flowHost.querySelectorAll('[data-flow-mode]')];
  let selected = 0;
  let mode = 'wire';
  let previousGroup = '';
  items.forEach((item, i) => {
    if (item.group !== previousGroup) {
      const label = document.createElement('div'); label.className = 'flow-group'; label.textContent = item.group; list.append(label); previousGroup = item.group;
    }
    const button = document.createElement('button'); button.type = 'button'; button.textContent = item.name; button.addEventListener('click', () => { selected = i; render(); }); list.append(button);
  });
  function render() {
    title.textContent = items[selected].name;
    description.textContent = items[selected].description;
    index.textContent = `${selected + 1} / ${items.length}`;
    kind.textContent = mode === 'wire' ? 'WIREFRAME · STRUCTURE' : 'VISUAL DESIGN · CONCEPT';
    screen.classList.toggle('wire-mode', mode === 'wire');
    screen.innerHTML = items[selected].body();
    [...list.querySelectorAll('button')].forEach((button,i) => button.setAttribute('aria-current', String(i === selected)));
    modes.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.flowMode === mode)));
  }
  modes.forEach(button => button.addEventListener('click', () => { mode = button.dataset.flowMode; render(); }));
  render();
}
