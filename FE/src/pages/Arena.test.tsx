import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Arena from "./Arena";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  jest.restoreAllMocks();
});

const activeState=()=>({
  code:'123456',phase:'question',index:7,seconds:20,totalQuestions:25,
  deadline:new Date(Date.now()+20000).toISOString(),serverNow:new Date().toISOString(),
  me:'Ana',isHost:false,votes:[],selected:['Sport','Nauka'],categories:[],musicCount:10,
  question:{text:'Koji je glavni grad Portugala?',category:'Sport',audioUrl:null},
  submitted:false,players:[{name:'Ana',host:false,score:200,correct:1,voted:true,answered:false}],
  hint:{level:0,maxLevel:2,mask:null,nextCost:15,balance:200,bonusEligible:true,totalLetters:7,revealedLetters:0,nextRevealLetters:2},
});
test('reopening the arena without a PIN restores the player from durable storage',async()=>{
  localStorage.setItem('pugs-arena',JSON.stringify({code:'123456',token:'returning-player'}));
  global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>activeState()});
  const view=render(<MemoryRouter initialEntries={['/arena']}><Arena/></MemoryRouter>);
  expect(await screen.findByText('Koji je glavni grad Portugala?')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/rooms/123456'),expect.objectContaining({headers:expect.objectContaining({'X-Player-Token':'returning-player'})}));
  expect(screen.getByText('200')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/Napusti/}));
  expect(localStorage.getItem('pugs-arena')).toContain('returning-player');
  fireEvent.click(screen.getByRole('button',{name:/Vrati se u meč/}));
  expect(await screen.findByText('Koji je glavni grad Portugala?')).toBeInTheDocument();
  view.unmount();
});
test('hint purchase uses the current question and shows only the server-provided letters',async()=>{
  localStorage.setItem('pugs-arena',JSON.stringify({code:'123456',token:'hint-player'}));
  const next={...activeState(),hint:{...activeState().hint,mask:null as string|null}};
  global.fetch=jest.fn().mockImplementation(async(url,options)=>{
    if(String(url).endsWith('/hint')){
      expect(JSON.parse(options.body)).toEqual({index:7,level:1});
      next.hint={level:1,maxLevel:2,mask:'L＿＿a＿＿＿',nextCost:40,balance:185,bonusEligible:false,totalLetters:7,revealedLetters:2,nextRevealLetters:4};
      next.players[0].score=185;
      return {ok:true,json:async()=>({ok:true})};
    }
    return {ok:true,json:async()=>JSON.parse(JSON.stringify(next))};
  });
  const view=render(<MemoryRouter initialEntries={['/arena']}><Arena/></MemoryRouter>);
  const hint=await screen.findByRole('button',{name:/Hint 1.*15/});
  await waitFor(()=>expect(hint).toBeEnabled());
  fireEvent.click(hint);
  expect(await screen.findByLabelText('Otkrivena slova')).toHaveTextContent('L＿＿a＿＿＿');
  expect(screen.getByRole('button',{name:/Hint 2.*40/})).toBeEnabled();
  expect(screen.queryByText(/Otkriveno.*slova/)).not.toBeInTheDocument();
  expect(screen.getByText(/Pomoć korišćena/)).toBeInTheDocument();
  view.unmount();
});
test.each([false,true])('Dalje locks an unanswered question and waits for the others (map: %s)',async(isMap)=>{
  localStorage.setItem('pugs-arena',JSON.stringify({code:'123456',token:'skip-player'}));
  let skipped=false;
  global.fetch=jest.fn().mockImplementation(async(url,options)=>{
    if(String(url).endsWith('/skip')){expect(JSON.parse(options.body)).toEqual({index:7});skipped=true;return {ok:true,json:async()=>({ok:true})};}
    return {ok:true,json:async()=>({...activeState(),submitted:skipped,skipped,
      question:{...activeState().question,isMap},players:activeState().players.map(p=>({...p,answered:skipped,skipped}))})};
  });
  const view=render(<MemoryRouter initialEntries={['/arena']}><Arena/></MemoryRouter>);
  const button=await screen.findByRole('button',{name:/Dalje/});await waitFor(()=>expect(button).toBeEnabled());
  fireEvent.click(button);
  expect(await screen.findByText('PITANJE JE PRESKOČENO')).toBeInTheDocument();
  expect(screen.getByText('Čekamo ostale igrače.')).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:/Dalje/})).not.toBeInTheDocument();
  expect(screen.queryByRole('button',{name:/Hint 1/})).not.toBeInTheDocument();
  expect(screen.getByText('200')).toBeInTheDocument();view.unmount();
});
test('a spectator host has no Dalje control',async()=>{
  localStorage.setItem('pugs-arena',JSON.stringify({code:'123456',token:'spectator'}));
  global.fetch=jest.fn().mockResolvedValue({ok:true,json:async()=>({...activeState(),isHost:true,hostParticipates:false})});
  const view=render(<MemoryRouter initialEntries={['/arena']}><Arena/></MemoryRouter>);
  expect(await screen.findByText('Ekipa je na potezu.')).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:/Dalje/})).not.toBeInTheDocument();view.unmount();
});
test("PIN invitations open the join form and preserve the PIN", () => {
  render(
    <MemoryRouter initialEntries={["/arena?code=123456"]}>
      <Arena />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("heading", { name: /Tvoja ekipa/i }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("PIN sobe")).toHaveValue("123456");
});
test("failed join shows the server error and allows another attempt", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    json: async () => ({ error: "Nema sobe sa tim PIN-om." }),
  });
  render(
    <MemoryRouter initialEntries={["/arena?code=123456"]}>
      <Arena />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Tvoj nadimak"), {
    target: { value: "Ana" },
  });
  fireEvent.submit(
    screen.getByRole("button", { name: /Ulazim u igru/i }).closest("form")!,
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Nema sobe sa tim PIN-om.",
  );
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: /Ulazim u igru/i }),
    ).toBeEnabled(),
  );
  expect(sessionStorage.getItem("pugs-arena")).toBeNull();
});
test("joining stores a private session and resumes state polling", async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ code: "123456", token: "secret" }),
    })
    .mockResolvedValue({
      ok: true,
      json: async () => ({
        code: "123456",
        phase: "countdown",
        index: -1,
        seconds: 20,
        deadline: new Date(Date.now() + 4000).toISOString(),
        serverNow: new Date().toISOString(),
        me: "Ana",
        isHost: false,
        votes: [],
        selected: ["Sport", "Nauka", "Priroda", "Istorija"],
        categories: [],
        players: [],
        question: null,
        musicCount: 5,
      }),
    });
  const view = render(
    <MemoryRouter initialEntries={["/arena?code=123456"]}>
      <Arena />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Tvoj nadimak"), {
    target: { value: "Ana" },
  });
  fireEvent.submit(
    screen.getByRole("button", { name: /Ulazim u igru/i }).closest("form")!,
  );
  expect(await screen.findByText("SPREMNI? KREĆEMO!")).toBeInTheDocument();
  expect(JSON.parse(sessionStorage.getItem("pugs-arena")!)).toEqual({
    code: "123456",
    token: "secret",
  });
  expect(global.fetch).toHaveBeenLastCalledWith(
    expect.stringContaining("/rooms/123456"),
    expect.objectContaining({
      headers: expect.objectContaining({ "X-Player-Token": "secret" }),
    }),
  );
  view.unmount();
});

test("live ranking shows scores, response speed and rank changes", async () => {
  sessionStorage.setItem(
    "pugs-arena",
    JSON.stringify({ code: "123456", token: "secret" }),
  );
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      code: "123456",
      phase: "question",
      index: 0,
      seconds: 20,
      deadline: new Date(Date.now() + 20000).toISOString(),
      serverNow: new Date().toISOString(),
      me: "Ana",
      isHost: false,
      votes: [],
      selected: ["Sport", "Nauka", "Priroda", "Istorija"],
      categories: [],
      musicCount: 5,
      question: {
        text: "Koji je glavni grad Italije?",
        category: "Kaladont",
        initial: "R",
        audioUrl: null,
      },
      submitted: true,
      myAnswer: "Rim",
      rankingLive: true,
      answeredCount: 1,
      competitorCount: 2,
      players: [
        {
          name: "Ana",
          host: false,
          score: 145,
          rank: 1,
          rankChange: 1,
          responseMs: 2000,
          averageMs: 2000,
          questionPoints: 145,
          fastest: true,
          correct: 1,
          answered: true,
          voted: true,
        },
        {
          name: "Boris",
          host: false,
          score: 0,
          rank: 2,
          rankChange: -1,
          responseMs: null,
          averageMs: null,
          questionPoints: 0,
          fastest: false,
          correct: 0,
          answered: false,
          voted: true,
        },
      ],
    }),
  });
  const view = render(
    <MemoryRouter initialEntries={["/arena?code=123456"]}>
      <Arena />
    </MemoryRouter>,
  );
  expect(
    await screen.findByRole("heading", { name: "Poredak uživo" }),
  ).toBeInTheDocument();
  expect(screen.getByText("2.00 s · ⚡ najbrži")).toBeInTheDocument();
  expect(screen.getByText("+145")).toBeInTheDocument();
  expect(screen.getByText("↑ 1")).toBeInTheDocument();
  expect(screen.getByText("↓ 1")).toBeInTheDocument();
  view.unmount();
});

test("a new room invitation ignores the previous room session", () => {
  sessionStorage.setItem(
    "pugs-arena",
    JSON.stringify({ code: "111111", token: "previous" }),
  );
  global.fetch = jest.fn();
  render(
    <MemoryRouter initialEntries={["/arena?code=222222"]}>
      <Arena />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText("PIN sobe")).toHaveValue("222222");
  expect(screen.getByLabelText("Tvoj nadimak")).toHaveValue("");
  expect(global.fetch).not.toHaveBeenCalled();
});
test("restoring an already finished match requires a fresh registration", async () => {
  sessionStorage.setItem(
    "pugs-arena",
    JSON.stringify({ code: "123456", token: "previous" }),
  );
  global.fetch = jest
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({ phase: "finished" }) });
  render(
    <MemoryRouter initialEntries={["/arena?code=123456"]}>
      <Arena />
    </MemoryRouter>,
  );
  expect(
    await screen.findByText(/Prethodna partija je završena/),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Tvoj nadimak")).toHaveValue("");
  expect(sessionStorage.getItem("pugs-arena")).toBeNull();
});
test("a participant removed by the host returns to the join form", async () => {
  sessionStorage.setItem(
    "pugs-arena",
    JSON.stringify({ code: "123456", token: "removed" }),
  );
  global.fetch = jest
    .fn()
    .mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: "Ponovo se pridruži sobi." }),
    });
  render(
    <MemoryRouter initialEntries={["/arena?code=123456"]}>
      <Arena />
    </MemoryRouter>,
  );
  expect(
    await screen.findByText(/Soba je zatvorena ili je čekaonica osvježena/),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("PIN sobe")).toHaveValue("123456");
  expect(screen.getByLabelText("Tvoj nadimak")).toHaveValue("");
  expect(sessionStorage.getItem("pugs-arena")).toBeNull();
});

test("host role switch enables categories only when the host participates", async () => {
  let participates = false;
  sessionStorage.setItem("pugs-arena", JSON.stringify({ code: "123456", token: "host-token" }));
  global.fetch = jest.fn().mockImplementation(async (url, options) => {
    if (String(url).endsWith("/participation")) {
      participates = JSON.parse(options.body).participates;
      return { ok: true, json: async () => ({ ok: true }) };
    }
    return { ok: true, json: async () => ({
      code: "123456", phase: "lobby", index: -1, seconds: 20,
      deadline: new Date().toISOString(), serverNow: new Date().toISOString(),
      isHost: true, hostParticipates: participates, me: "Admin", votes: [], selected: [],
      categories: ["Sport", "Nauka", "Priroda", "Istorija"], musicCount: 0, music: null,
      players: [{ name: "Admin", host: true, participating: participates, voted: false, score: 0, correct: 0, answered: false }],
      question: null, answer: null, artist: null, submitted: false, myAnswer: null, points: null,
    }) };
  });
  render(<MemoryRouter initialEntries={["/arena?code=123456"]}><Arena /></MemoryRouter>);
  const category = await screen.findByRole("button", { name: /Sport/ });
  expect(category).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /Igram sa ekipom/ }));
  await waitFor(() => expect(category).toBeEnabled());
  expect(screen.getByRole("button", { name: /Igram sa ekipom/ })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: /Samo vodim partiju/ }));
  await waitFor(() => expect(category).toBeDisabled());
});
