"""Arithmetic and screen test. Run: python3 test/ui.py [folder for screenshots]"""
import json, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp'
URL = (Path(__file__).resolve().parent.parent / 'app/src/main/assets/index.html').as_uri()
T0 = datetime(2026, 12, 31, 16, 40, tzinfo=timezone(timedelta(hours=8)))
STUB = "window.files=[];window.Android={setReminders:j=>window.cfg=JSON.parse(j),askNotify:()=>setTimeout(()=>onNotify(true),5),testReminder(){},battery(){},saveFile:(n,t,x)=>files.push([n,x]),openFile(){}};"
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 390, 'height': 800}, timezone_id='Asia/Manila')
    g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
    g.clock.install(time=T0); g.add_init_script(STUB); g.goto(URL); g.clock.run_for(100)
    ev = g.evaluate
    shot = lambda n, full=False: g.screenshot(path=f'{OUT}/{n}.png', full_page=full)
    near = lambda a, x: abs(a - x) < 1e-6
    shot('first', True)
    g.click('text=Start using Coop Log'); assert ev('S.ready')
    g.clock.run_for(6000)
    shot('empty', True)
    # feeding, water: 190 x 110 g, 60/40, cages of 4
    assert ev("[0,1].map(i=>mealKg(S,day,i))") == [12.5, 8.4] and ev("[0,1].map(i=>cageGrams(S,i))") == [264, 176]
    assert '264 g per cage of 4' in g.inner_text('#app')
    g.click('.tick >> nth=0'); assert ev("fedOn(S,day)") == 12.5 and ev('cfg.done') == ['feed0']
    g.click('#toast button'); assert ev("fedOn(S,day)") == 0
    g.click('.tick >> nth=0')
    for i in range(3): g.click(f'.jug >> nth={i}')
    assert ev('litresOn(S,day)') == 48 and {'water0', 'water1', 'water2'} <= set(ev('cfg.done'))
    assert '40 L on a mild day and 76 L' in g.inner_text('#app')
    g.click('.jug >> nth=0'); g.fill('[name=t]', '06:12'); g.click('dialog [type=submit]'); assert '6:12 AM' in g.inner_text('.jugs')
    # eggs, in two rounds, with a bad entry refused
    g.click('text=Add eggs'); g.fill('[name=n]', '100'); g.fill('[name=bad]', '101'); g.click('dialog [type=submit]'); assert 'cannot be more' in g.inner_text('.err')
    shot('eggs'); g.fill('[name=bad]', '2'); g.click('dialog [type=submit]')
    g.click('text=Add eggs'); g.fill('[name=n]', '48'); g.click('dialog [type=submit]')
    assert ev('eggsOn(S,day)') == 148 and g.inner_text('.big b') == '78%', g.inner_text('.big b')
    assert '4 trays and 28 eggs' in g.inner_text('.hero')
    # stock: 2 sacks counted now, then a purchase
    g.click('text=Tap to enter how much'); g.fill('[name=sacks]', '2'); g.fill('[name=loose]', '5'); g.click('dialog [type=submit]')
    assert near(ev('stockKg(S)'), 105) and 'about 5 days' in g.inner_text('#app')
    g.click('.tick:has-text("Mark fed")'); assert near(ev('stockKg(S)'), 96.6)
    g.click('text=Hens changed'); g.fill('[name=n]', '1'); g.click('dialog [type=submit]'); assert ev('hensOn(S,day)') == 189 and ev("hensOn(S,'2026-12-30')") == 190
    g.click('#toast button'); assert ev('hensOn(S,day)') == 190
    g.click('text=Ran out'); assert 'Vitamins have run out' in g.inner_text('#app')
    # two weeks of older records, falling at the end
    ev("""()=>{for(let i=1;i<=24;i++){if(i===12)continue;const k=shift(today(),-i);S.days[k]={feed:[{id:id(),slot:0,kg:10.5,t:'06:05'},{id:id(),slot:1,kg:10.4,t:'16:02'}],water:[1,2,3].map(()=>({id:id(),t:'06:30',L:20})),eggs:[{id:id(),t:'16:30',n:i<4?120:140+i%5*3,bad:1}],vit:[],note:i===3?'Very hot <b>afternoon</b>':''}}setStock(S,94.5);save();draw()}""")
    assert near(ev("avgRate(S,shift(today(),-1),3).rate"), 120 / 190)
    assert 'Laying fell from' in g.inner_text('#app'); g.clock.run_for(6000); shot('today', True)
    g.click('[aria-label="Day before"]'); assert g.inner_text('.top h1') == 'Yesterday'; g.click('[aria-label="Day after"]')
    # money
    g.click('nav >> text=Money'); g.click('text=Bought feed'); g.fill('[name=qty]', '2'); g.click('dialog [type=submit]'); assert near(ev('stockKg(S)'), 194.5)
    g.click('text=Vitamins'); g.fill('[name=amt]', '350'); g.click('dialog [type=submit]'); assert ev('S.vitOut') == ''
    have = ev('eggsOnHand(S,today())')
    g.click('text=Sold eggs'); g.fill('[name=tr]', '10'); g.fill('[name=amt]', '2400'); g.click('dialog [type=submit]')
    assert ev('eggsOnHand(S,today())') == have - 300 and ev('S.cfg.trayPrice') == 240
    g.click('text=Sold eggs'); g.fill('[name=n]', '15'); assert g.input_value('[name=amt]') == '120'; g.click('dialog [data-c]')
    m = ev("monthMoney(S,'2026-12')"); assert (m['sold'], m['spent'], m['left']) == (2400, 3950, -1550)
    be = ev('breakEven(S,today())'); assert near(be['cost'], 752.4) and be['eggs'] == 95 and near(be['rate'], .5)   # 20.9 kg x 36; 752.4 / 8 = 94.05
    fc = ev('feedCost(S,today(),7)'); eggs = 3 * 120 + sum(140 + i % 5 * 3 for i in range(4, 8))
    assert near(fc['perEgg'], 20.9 * 7 * 36 / eggs) and near(fc['kgDozen'], 20.9 * 7 / eggs * 12)
    g.clock.run_for(6000); shot('money', True)
    g.click('nav >> text=History'); assert '<b>afternoon' in g.inner_text('#app'); shot('history', True)
    # setup: correcting the count, reminders, files
    g.click('nav >> text=Setup'); g.click('[role=switch]'); g.clock.run_for(50); assert ev('cfg.on') and [r['time'] for r in ev('cfg.list')] == ['06:00', '16:00', '06:00', '12:00', '16:00', '16:30', '07:00']
    g.fill('[name=s0]', '70'); g.click('text=Save setup'); assert 'add up to 100' in g.inner_text('form .err'); g.fill('[name=s0]', '60')
    g.fill('[name=hens]', '188'); g.fill('[name=hatch]', '2026-08-13'); g.click('text=Save setup'); assert ev('hensOn(S,today())') == 188 and ev('ageWeeks(S,today())') == 20
    g.clock.run_for(6000); shot('setup', True)
    g.click('button:has-text("Save a backup")'); g.click('button:has-text("Export daily")'); back, table = ev('files[0][1]'), ev('files[1][1]')
    assert table.split('\r\n')[-1].startswith('2026-12-31,188,148,2,78.7,'), table.split('\r\n')[-1]
    before = ev('[stockKg(S),eggsOnHand(S,today()),Object.keys(S.days).length,S.money.length]')
    ev('S=newState()'); ev('t=>onFile(t)', back); g.click('dialog [type=submit]'); assert ev('[stockKg(S),eggsOnHand(S,today()),Object.keys(S.days).length,S.money.length]') == before
    ev("onFile('{}')"); assert 'not a Coop Log' in g.inner_text('#toast')
    # cleaning schedule
    assert ev("JOBS.filter(j=>jobDue(S,j)<=today()).map(j=>j.id)") == ['drinkers', 'look', 'waste']
    g.click('nav >> text=Care'); g.clock.run_for(6000); shot('care', True)
    by = lambda: ev("cfg.list.find(r=>r.id==='care').byDate")
    assert by()['2026-12-31'] == 'Clear the droppings.'
    g.click('.row:has-text("Clear the droppings") .tick'); d = by()
    assert '2026-12-31' not in d and d['2027-01-01'] == 'Scrub the water containers.' and 'Clear the droppings' in d['2027-01-03'] and 'droppings' not in d['2027-01-02']
    g.click('text=Clear the droppings'); g.fill('[name=n]', '2'); g.click('dialog [type=submit]'); assert ev("jobDue(S,JOBS[2])") == '2027-01-02'
    g.click('summary >> nth=1'); g.clock.run_for(50); g.click('.row:has-text("Wash the drinkers") .tick'); assert g.locator('details[open]').count() == 1; g.clock.run_for(6000); shot('guide', True)
    assert ev("(()=>{const r=restore(JSON.stringify(S));return [r.care,r.cfg.careDays,r.careStart]})()") == ev("[S.care,S.cfg.careDays,S.careStart]")
    # tomorrow: a fresh day, records kept after a restart
    g.click('nav >> text=Today'); g.clock.set_system_time(T0 + timedelta(hours=10)); ev('onShow()'); assert ev('day') == '2027-01-01' and ev('cfg.done') == []
    g.reload(); assert ev("eggsOn(S,'2026-12-31')") == 148
    assert ev('handleBack()') is False; g.click('nav >> text=Money'); assert ev('handleBack()') is True
    # records saved by version 101 carry over
    o = ev("""()=>{const s=newState();s.ready=true;delete s.cfg.waterTimes;delete s.cfg.split;delete s.cfg.perCage;Object.assign(s.cfg,{jugs:3,jugL:20,waterTime:'06:30'});
      s.days['2026-12-31']={...blankDay(),water:[{id:1,t:'06:30',L:20},{id:2,t:'06:31',L:20}],eggs:[{id:3,t:'16:30',n:150,bad:0}]};const r=restoreOwn(JSON.stringify(s));return[r.ready,r.cfg.jugL,r.cfg.waterTimes.length,r.cfg.split,r.days['2026-12-31'].water.map(w=>[w.slot,w.L]),eggsOn(r,'2026-12-31')]}""")
    assert o == [True, 16, 3, [60, 40], [[0, 20], [1, 20]], 150], o
    # overselling and an empty store never leave a debt behind
    r = ev("""()=>{const s=newState();s.days['2026-01-01']={...blankDay(),eggs:[{id:1,t:'01:00',n:10,bad:0}],feed:[{id:2,slot:0,t:'01:00',kg:30}]};s.money.push({k:'sale',d:'2026-01-02',qty:50,amt:1});
      s.days['2026-01-03']={...blankDay(),eggs:[{id:3,t:'01:00',n:7,bad:2}]};const a=eggsOnHand(s,'2026-01-03');setStock(s,0);s.days['2026-01-03'].feed.push({id:4,slot:0,t:'01:00',kg:20});buyFeed(s,{k:'feed',d:'2026-01-03',kg:50,amt:1,qty:1});return[a,stockKg(s)]}""")
    assert r == [5, 50], r
    for w in (320, 390):
        g.set_viewport_size({'width': w, 'height': 640})
        for v in ('today', 'care', 'history', 'money', 'setup'):
            ev(f"go('{v}')"); assert ev('document.documentElement.scrollWidth') <= w, (w, v)
    assert not errs, errs
    print('all good')
