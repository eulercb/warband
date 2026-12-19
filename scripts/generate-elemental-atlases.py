"""Bake Warband's continuous material animations from deterministic noise fields."""
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = 112
COLUMNS, ROWS = 4, 6
OUTPUT = Path(__file__).resolve().parents[1] / 'public/fx'
noise = np.random.default_rng(8718).random((128, 128))
v, u = np.mgrid[0:1:complex(SIZE), 0:1:complex(SIZE)]
x, y = u * 2 - 1, v * 2 - 1
r = np.hypot(x, y)


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def field(x, y):
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    a, b = smooth(x - i), smooth(y - j)
    return (
        noise[i % 128, j % 128] * (1 - a) * (1 - b)
        + noise[(i + 1) % 128, j % 128] * a * (1 - b)
        + noise[i % 128, (j + 1) % 128] * (1 - a) * b
        + noise[(i + 1) % 128, (j + 1) % 128] * a * b
    )


FIRE = [(40, 29, 39), (108, 47, 42), (222, 60, 24), (255, 144, 48),
        (255, 213, 105), (255, 249, 206)]
DUST = [(33, 27, 41), (65, 49, 61), (116, 71, 68), (198, 105, 67),
        (255, 185, 98), (255, 241, 194)]
ICE = [(50, 90, 132), (74, 127, 164), (119, 190, 207), (215, 251, 255)]
WIND = [(59, 86, 77), (119, 164, 143), (202, 230, 198), (244, 251, 226)]


def image(level, density, palette):
    heat = np.round(np.clip(level, 0, 1) * 15).astype(np.uint8)
    alpha = np.round(np.clip(density, 0, 1) * 15).astype(np.uint8)
    colors = np.stack([np.interp(np.linspace(0, 1, 16),
                                np.linspace(0, 1, len(palette)), np.array(palette)[:, c])
                       for c in range(3)], axis=-1).astype(np.uint8)
    return np.where(alpha > 0, alpha * 16 + heat, 0), colors


def breath(t):
    side = (v * 2 - 1) * (.36 + .64 * u)
    flow = u - t * 1.07
    bend = side + .18 * np.sin(u * 8 - t * 8) + .13 * field(flow * 4, side * 3)
    large = field(flow * 6 + bend * 2, bend * 6 - t * 2.2)
    curl = field(flow * 13 + large * 2, bend * 15 + large * 3)
    fine = field(flow * 27 + bend * 10, bend * 27 + flow * 5)
    body = smooth((large * .52 + curl * .33 + fine * .15 - .22) * 2.45)
    edge = smooth((1 - np.abs(v * 2 - 1)) * 5)
    front = smooth((1 - u + (large - .5) * .18) * 11) * smooth((1 - u) * 16)
    swept = smooth((u - t * .7 + .19 + curl * .14) * 12)
    heat = .18 + body * .72 - u * .19 - t * .39
    return image(heat, body * edge * front * swept * smooth(u * 28) * (1 - t ** 2), FIRE)


def ancient_dragon_breath(t):
    span = (v * 2 - 1) * (.16 + .84 * u)
    flow = u - 1.75 * t
    drift = span + .06 * np.sin(u * 11 - t * 8) * smooth(u * 3)
    body = field(18 + flow * 9 + drift * 4, 25 + drift * 7)
    curls = field(41 + flow * 18 + body * 3, 13 + drift * 16 - t)
    sparks = field(7 + flow * 45, 58 + drift * 44)
    skirt = smooth((1 - np.abs(v * 2 - 1)) * (4 + 2 * u))
    core = np.exp(-((v * 2 - 1) / (.19 + u * .64)) ** 2)
    tongue = smooth((body * .57 + curls * .43 - .24) * 2.3)
    end = smooth((1 - u) * 13 + (body - .58) * 2)
    root = smooth(u * 40 + .21)
    density = skirt * end * root * (.68 * tongue + .58 * core * (1 - .61 * u)
                                    + .24 * smooth((sparks - .7) * 6))
    heat = .35 + .35 * tongue + core * (.61 - .51 * u) + .12 * curls
    return image(heat, density, FIRE)


def fireball(t):
    spread = .44 + .56 * smooth(t * 2.95)
    a, b = x / spread, (y + t * .11) / spread
    broad = field(a * 3 + 9, b * 3 + 7 - t * 3)
    curls = field(a * 7 + broad * 2, b * 7 + broad * 2 - t * 3)
    detail = field(a * 16 + curls * 2, b * 16 - t * 4)
    billows = smooth((1 - np.hypot(a, b) + (broad - .51) * .5) * 4)
    cloud = billows * (.38 + .62 * smooth((curls + detail * .17 - .3) * 2))
    reach = np.exp(-((r - .89) / .07) ** 2) * broad * (1 - smooth(t * 5))
    heat = .29 + cloud * .74 - t * .65 - b * .04
    return image(heat, (cloud * (1 - t) ** .88 + reach * .68) * smooth((1-r)*25), FIRE)


def meteor(t):
    # A fast floor-level blast, then a dense debris cloud rolling away from impact.
    front = .59 + .38 * smooth(t * 3)
    spread = .35 + .63 * smooth(t * 2.8)
    n = field(x * 7 / spread + 18, (y + .26 * t) * 6 / spread + 7)
    grit = field(x * 26 + n * 2, y * 24 + n * 2)
    wave = np.exp(-((r - front + (n-.5)*.11)/(.09 + t*.08))**2)
    dust = smooth((1 - np.hypot(x, y + t * .17) / spread + (n-.5)*.45) * 4)
    core = np.exp(-(r / (.2 + t * .26)) ** 2) * (1 - smooth(t * 3.5))
    alpha = (wave * (.29 + .6*grit) * (1 - t)**2 + dust * n * .6 + core) * (1-t)
    return image(.13 + core*.81 + wave*(.48 - t*.28) + grit*.2,
                 alpha * smooth((1-r)*30), DUST)


def frost(t):
    front = .65 + .32 * smooth(t * 3)
    spread = .5 + .5 * smooth(t * 2.4)
    n = field(x * 6 / spread + t * 1.3, y * 6 / spread + t * 2 + 14)
    detail = field(x * 17 + n * 3, y * 17 + n * 3)
    fringe = np.exp(-((r - front + (n-.5)*.20)/(.09 + t*.08))**2)
    fog = smooth((spread-r + (n-.45)*.25)*4) * n
    alpha = (fringe * (.15 + detail * .72) + fog*.63) * (1-t)**1.3
    return image(.28 + detail*.48 + fringe*.2, alpha * smooth((1-r)*26), ICE)


def gust(t):
    side = (v * 2 - 1) * (.45 + .55 * u)
    head = u - t * .82
    curl = side + .09 * np.sin(u * 8 - t * 6)
    n = field(head * 4 + curl * 3, curl * 7 + t * 2)
    stream = np.abs(np.sin((curl * 2.75 + .32 * n + .55 * head) * np.pi))
    threads = smooth((stream-.52)*2.2)
    wave = smooth((.38 - np.abs(u - .69 - t*.23 + (n-.5)*.31))*5.6)
    edges = smooth((1 - np.abs(v * 2 - 1)) * 4) * smooth((1-u)*22)
    return image(.33 + threads*.47, edges * wave * (.22 + threads*.74) * n * (1-t)**1.35, WIND)


def dragon_pressure_front(t, dust=False):
    # The host moves the footprint. The atlas curls material behind its live edge.
    theta = v * np.pi * 2
    turn_x, turn_y = np.cos(theta), np.sin(theta)
    bulk = field(9 + turn_x * 4 + u * 6 - 2 * t,
                 22 + turn_y * 4 + u * 8 + 3 * t)
    grain = field(29 + turn_x * 13 + u * 21 - t * 5,
                  41 + turn_y * 13 - u * 13 + t * 4)
    swirl = .076 * np.sin(theta * 5 + u * 8 - t * 6) + .13 * (bulk - .5)
    edge = np.exp(-((u - .91 - swirl) / (.11 if dust else .077)) ** 2)
    wake = np.exp(-((u - .73 - swirl * 1.8) / (.15 if dust else .18)) ** 2)
    sheared = smooth((np.sin(theta * 13 + u * 10 + grain * 3 - t * 8) - .12) * 1.25)
    flecks = smooth((grain - (.61 if dust else .57)) * 5)
    alpha = (edge * (.25 + .72 * bulk) + wake * (.14 + .4 * sheared) * bulk
             + flecks * (edge + wake) * .47) * smooth((1-u)*40)
    if dust:
        return image(.27 + bulk * .29 + edge * .24 + flecks * .27, alpha, DUST)
    return image(.43 + bulk * .23 + edge * .26 + flecks * .12, alpha,
                 [(36, 54, 65), (91, 133, 145), (166, 209, 213), (229, 251, 245)])


def vortex(t):
    theta = np.arctan2(y, x)
    phase = theta * 3 - 12 * r + t * 9
    warp = field(x * 8 + t * 2, y * 8 + t * 3)
    coils = smooth((np.cos(phase + warp * 2) - .08) * 1.4)
    body = smooth((r - .16) * 4) * smooth((1-r)*9)
    vapor = field(x * 16 + warp * 2, y * 16 - t * 2)
    return image(.3 + .45 * coils, body * coils * (.23 + vapor*.74) * (1-t)**1.25, WIND)


def eruption(t):
    noise1 = field(x * 6 + 6, y * 6 + 21)
    hot = field(x * 14 + noise1 * 5, y * 14 + noise1 * 3)
    fissures = np.exp(-((hot - .56) / .085) ** 2)
    spread = .54 + .43 * smooth(t * 3)
    floor = smooth((spread - r + (noise1 - .5) * .21) * 7) * smooth((1-r)*16)
    rising = field(x * (9 - 4*t), (y + t * .43) * (8 - 4*t) + 11)
    ash = smooth((1 - np.hypot(x * 1.6, (y + t * .24) * 1.15)) * 4) * rising
    return image(.16 + fissures * (.72 - t*.62), (floor * fissures * .89 + ash * t * .76) * (1-t), FIRE)


def cold_cone(t):
    side = v * 2 - 1
    drift = u - t * .87
    broad = field(drift * 5 + side, side * 5 + t * 2)
    spray = field(drift * 22 + broad * 2, side * 12 + broad * 4)
    stream = smooth((broad*.66 + spray*.34 - .23)*2.4)
    width = smooth((1-abs(side))*5) * smooth(u*15)
    front = smooth((1-u)*17) * smooth((u - t * .67 + .22 + broad*.16) * 9)
    return image(.32 + stream*.62, stream*width*front*(1-t)**1.25, ICE)


def ion_trail(t):
    bend = .18 * np.sin(x * 26 + t * 9) + .12 * np.sin(x * 48 - t * 11)
    n = field(x * 13 - t * 4, y * 11 + t * 3)
    plasma = np.exp(-((y-bend) / (.21 + n*.29 + t*.12))**2)
    corona = np.exp(-((y+bend*.7)/(.48+t*.2))**2) * n
    ends = smooth((1-abs(x))*10) * smooth((1-abs(y))*4)
    return image(.42 + plasma*.52, (plasma*.59 + corona*.52)*ends*(1-t)**1.45,
                 [(44,49,124), (96,103,199), (115,192,252), (221,251,255)])


def grit_wave(t):
    n = field(x * 8 + t * 2, y * 8 - t)
    grit = field(x * 27 + n * 4, y * 27 - n * 2)
    front = .43 + .54 * smooth(t * 2.1)
    wave = np.exp(-((r - front + (n-.5)*.18) / (.11 + t*.08))**2)
    dust = smooth((front - r + (n-.5)*.15) * 8)
    alpha = (wave * (.23 + grit*.71) + dust * n*.21) * smooth((1-r)*16) * (1-t)**1.2
    return image(.24 + n*.42 + wave*.2, alpha,
                 [(52,45,40), (113,87,63), (182,150,104), (239,212,153)])


ARCANE = [(37, 28, 85), (87, 57, 172), (153, 130, 248), (213, 241, 255)]
WARD = [(28, 42, 99), (52, 111, 174), (106, 206, 235), (224, 252, 255)]
HEAL = [(26, 65, 98), (52, 147, 157), (115, 228, 192), (232, 255, 228)]


def arcane(t):
    theta = np.arctan2(y, x)
    plane = field(x * 9 + t * 4, y * 9 - t * 2)
    sweep = .47 + .47 * smooth(t * 3.5)
    facets = np.cos(theta * 6) * .052 + (plane - .5) * .13
    edge = np.exp(-((r - sweep + facets)/(.055 + t * .06))**2)
    refraction = np.exp(-((r - sweep * .74 - facets)/.07)**2) * plane
    return image(.28 + edge*.65, (edge*(.29+plane*.64) + refraction*.7) *
                 smooth((1-r)*17)*(1-t)**1.3, ARCANE)


def shield_cone(t):
    side = v * 2 - 1
    plane = field(u * 17 + side * 3, side * 7 + t * 4)
    shell = .46 + .48 * smooth(t * 3.2)
    curve = plane*.05 + side**2*.09
    front = np.exp(-((u-shell+curve)/(.1+t*.055))**2)
    rear = np.exp(-((u-shell*.77+curve)/.079)**2)
    edge = smooth((1-abs(side))*5) * smooth((1-u)*16)
    return image(.3 + plane*.41 + front*.23, (front*.79+rear*.37)*edge*(1-t)**1.2, WARD)


def transfer(t):
    wobble = .19*np.sin(6*x-t*6)
    n = field(x*10-t*6, y*8+t*2)
    strands = sum(np.exp(-((y - wobble*side - .1*side)/(.14+n*.06))**2)
                  for side in [-1, 1])
    edge = smooth((1-abs(x))*14) * smooth((1-abs(y))*4)
    return image(.35+n*.51, strands*edge*(.56+n*.34)*(1-t)**1.62, HEAL)


def bind(t):
    theta = np.arctan2(y, x)
    phase = 2*np.pi*t
    ripples = field(x*8 + np.sin(phase)*.6, y*8 + np.cos(phase)*.6)
    lights = .54 + .46*np.sin(theta*7 + phase + ripples*1.8)
    ring = np.exp(-((r-.88+(ripples-.5)*.13)/.095)**2)
    mist = smooth((.92-r)*5)*ripples*.12
    return image(.35+lights*.43, (ring*(.094+lights*.19)+mist)*smooth((1-r)*19), ARCANE)


def pounce(t):
    # Forward-moving dirt and turf behind a heavy, directional landing.
    n = field((x-t*.45)*11, y*11 + 14)
    front = .27+.67*smooth(t*2.7)
    lobes = np.hypot(x*1.02-t*.12, y*1.27)
    swell = np.exp(-((lobes-front+(n-.5)*.18)/(.085+t*.09))**2)
    direction = smooth((x+.5)*1.8)
    soil = swell*(.27+n*.72)*(.29+direction*.71)
    return image(.18+n*.55, soil*smooth((1-r)*13)*(1-t)**1.2,
                 [(49,44,39), (95,79,57), (144,125,82), (216,192,130)])


def roar(t):
    # Compressed air racing outward in two fronts, with a little lip flutter.
    theta = np.arctan2(y, x)
    n = field(x*14+t*3, y*14+t*3)
    ripple = np.sin(theta*6+2*r-t*6)*.065 + (n-.5)*.08
    front = .27+.67*smooth(t*2.35)
    wave = np.exp(-((r-front+ripple)/(.043+t*.074))**2)
    echo = np.exp(-((r-front*.63+ripple)/(.055+t*.063))**2)
    return image(.23+n*.49, (wave*.78+echo*.32)*(.53+n*.31)*smooth((1-r)*18)*(1-t),
                 [(47,58,61), (97,113,114), (171,192,184), (229,237,215)])


ROOT = [(36,48,35), (73,92,52), (131,156,74), (210,223,144)]
BRIAR = [(46,33,39), (97,68,55), (157,109,65), (231,183,112)]
WATER = [(29,68,77), (56,125,130), (110,224,177), (205,250,218)]
GROVE = [(46,68,54), (106,146,94), (174,200,125), (253,224,156)]


def roots(t, briar=False):
    angle = t*2*np.pi
    broad = field(x*5+12, y*5+21)
    bend = field(x*9+broad*3, y*9+broad*4)
    fiber = np.exp(-((bend-.51)/.063)**2)
    floor = smooth((.94-r + (broad-.5)*.16)*6) * smooth((1-r)*16)
    pulse = .69+.23*np.sin(angle + broad*5 + (r if briar else -r)*3)
    return image(.28 + fiber*.43 + broad*.12,
                 floor * (fiber*.26 + broad*.12) * pulse,
                 BRIAR if briar else ROOT)


def spring_field(t):
    phase=t*2*np.pi
    n=field(x*8+np.cos(phase)*.42, y*8+np.sin(phase)*.42)
    wave = .5 + .5*np.cos(n*8 + r*17 - phase)
    basin = smooth((.94-r + (n-.5)*.1)*7) * smooth((1-r)*17)
    return image(.27+wave*.52, basin*(.075+wave*.21)*(.7+n*.3), WATER)


def grove_field(t):
    phase=t*2*np.pi
    n=field(x*8+np.cos(phase)*.35, y*8+np.sin(phase)*.35)
    petals = smooth((field(x*24+n, y*24+n)-.63)*6)
    bed = smooth((.91-r + (n-.5)*.24)*8) * smooth((1-r)*18)
    return image(.22+n*.4+petals*.29, bed*(n*.13+petals*.26)*(.76+n*.24), GROVE)


def leaf_burst(t):
    n=field(x*11+4, y*11-t*4)
    edge = .35+.63*smooth(t*2.7)
    wave = np.exp(-((r-edge+(n-.5)*.18)/(.14+t*.06))**2)
    leaf = smooth((field(x*26+n, y*26-t*9)-.45)*3)
    return image(.36+n*.48, wave*leaf*smooth((1-r)*16)*(1-t)**1.1, GROVE)


CHAOS = [(36,23,72), (88,41,133), (165,81,176), (218,151,227), (255,228,201)]
WARD_CHAOS = [(34,36,75), (70,66,123), (113,135,148), (175,227,184)]


def scale_embers(t):
    n = field(x*18 + 4, y*18-t*6)
    crust = field(x*11+n*2, y*11+n*2)
    front = .41+.57*smooth(t*2.8)
    sparks = np.exp(-((r-front+(n-.5)*.22)/(.13+t*.09))**2)
    cells = smooth((crust-.32)*3)
    alpha = sparks*cells*smooth((1-r)*17)*(1-t)**1.3
    return image(.25+n*.45+cells*.21-t*.15, alpha, FIRE)


def chaos_tide(t, pull=False):
    theta = np.arctan2(y,x)
    n = field(x*12+t*3, y*12-t*4)
    twist = theta*4 + r*13*(1 if pull else -1) + t*10
    coils = smooth((np.sin(twist + n*2.7)-.1)*1.8)
    front = .95-.69*t if pull else .40+.57*smooth(t*2.8)
    belt = np.exp(-((r-front+(n-.5)*.18)/(.17+t*.05))**2)
    detail = field(x*27+n*4, y*28+t*3)
    alpha = belt*(.19+coils*.8)*(.52+detail*.47)*smooth((1-r)*16)*(1-t)**1.22
    return image(.28+coils*.45+detail*.2, alpha, CHAOS)


def wild_ward(t):
    theta=np.arctan2(y,x)
    phase=t*2*np.pi
    n=field(x*5+np.cos(phase)*.52,y*5+np.sin(phase)*.52)
    tide = .5+.5*np.sin(theta*5 + r*8 + phase + n*4)
    veins = np.exp(-((n-.52)/.083)**2)
    floor=smooth((.98-r+(n-.5)*.13)*6)*smooth((1-r)*19)
    return image(.23+tide*.45+veins*.24, floor*(.11+veins*.19+tide*.11), WARD_CHAOS)


def hex_field(t):
    pulse=t*2*np.pi
    n=field(x*6+np.sin(pulse)*.45, y*6+np.cos(pulse)*.45)
    veins=field(x*14+n*4,y*14+n*4)
    fissure=np.exp(-((veins-.52)/.07)**2)
    base=smooth((.97-r+(n-.5)*.17)*6)*smooth((1-r)*21)
    shimmer=.65+.3*np.sin(pulse+n*5)
    return image(.24+n*.32+fissure*.35, base*(.1+fissure*.27)*shimmer,
                 [(31,21,49),(75,32,97),(142,66,139),(215,135,193)])


def rage_heat(t):
    phase = 2 * np.pi * t
    rise = field(x * 7 + np.cos(phase) * .8, y * 5 + np.sin(phase) * .9)
    curls = field(x * 12 + rise * 4, (y + np.sin(phase) * .11) * 8)
    heat = smooth((rise * .42 + curls * .58 - .34) * 3.15)
    wings = np.sqrt(((np.abs(x) - .35) / .55)**2 + ((y - .04) / .96)**2)
    fade = smooth((1 - wings + (rise-.5) * .35) * 4) * smooth((1-r)*14)
    return image(.31 + heat * .68 + y * .24, fade * heat * .82, FIRE)


def leap_dust(t):
    theta = np.arctan2(y, x)
    lift = field((x - t * .24) * 8 + 22, (y + t * .12) * 9)
    grit = field(x * 25 + lift * 3, y * 25 + lift * 3)
    rim = .70 + .27 * smooth(t * 2.7)
    ribs = .57 + .43 * np.sin(theta * 8 + (lift - .5) * 3.8)
    front = np.exp(-((r-rim+(lift-.5)*.17)/(.105+t*.15))**2)
    tumble = smooth((.8-r+lift*.19)*3) * smooth((lift-.35)*3)
    return image(.23 + grit * .46 + front * .27 - t*.2,
                 (front*ribs*(.28+.7*grit) + tumble*.64)*smooth((1-r)*14)*(1-t),
                 [(42,30,27),(83,53,34),(169,109,62),(231,176,113),(255,217,159)])


def leap_thunder(t):
    theta = np.arctan2(y, x)
    n = field(x * 16 + 11, y * 16 + 8)
    cell = np.sin(theta * 5 + (n-.5)*.46 + r*.63 + np.sin(t*23) * .1)
    veins = np.exp(-(cell / (.20 - .09*r))**2)
    surge = smooth((1-r)*22)*smooth(r*18)*(1-t)**1.65
    crown = np.exp(-((r-.90+(n-.5)*.13)/(.055+t*.10))**2)
    return image(.39+veins*.55+crown*.20, (veins + crown*.74*n)*surge,
                 [(32,49,83),(53,113,150),(89,187,223),(184,237,248),(245,251,249)])


def axe_wind(t, pull=False):
    theta = np.arctan2(y, x)
    bend = field(x * 14 + 17 + t*4, y * 14 + 2 - t*3)
    grain = field(x * 26 + bend, y * 26 + bend)
    travel = 3 * theta + (12 if pull else 7) * r + t*11
    crest = np.maximum(0, np.cos(travel + (bend-.5)*1.3)) ** 3
    radius = .91 - t*.62 if pull else .84 + .1*t
    vane = np.exp(-((r-radius+(bend-.5)*.16)/(.145+t*.045))**2)
    gust = np.exp(-((r-(radius-.26))/(.23+t*.10))**2) * (1-r)
    palette = [(48,48,51),(97,90,85),(169,154,134),(225,217,189),(255,244,210)]
    if pull:
        palette = [(30,57,70),(70,112,129),(126,171,185),(196,226,223),(234,250,234)]
    return image(.32 + crest*.47 + grain*.2,
                 (vane*(.32+.85*crest)+gust*crest*.96)*(.58+grain*.42)*smooth((1-r)*14)*(1-t)**1.35,
                 palette)


def bard_shelter(t):
    # The curtain curls up the flanks of a lyre. Leave the face and hands clear.
    phase = np.pi * 2 * t
    grain = field(x * 9 + .7 * np.cos(phase), y * 5 + .7 * np.sin(phase))
    shimmer = field(x * 20 - grain * 2, y * 11 + np.cos(phase) * .87)
    edge = .72 - .51 * (y + .09)**2 + .075 * np.sin(5 * y + phase)
    d = np.abs(x) - edge + (grain - .5) * .13
    flow = 10 * y + 3 * d + phase + grain * 2
    folds = .5 + .5 * np.cos(flow)
    outer = np.exp(-((d - .105 + .06 * folds) / .056)**2)
    inner = np.exp(-((d + .135 + .055 * np.sin(flow)) / .082)**2)
    satin = np.exp(-(d / .23)**2) * (.54 + .45 * folds)
    flare = np.exp(-((np.abs(x) - .6) / .27)**2 - ((y + .39) / .25)**2)
    fade = smooth((.94 - np.abs(y)) * 4.3) * smooth((1 - np.abs(x)) * 13)
    heat = .15 + .48 * outer + .34 * inner + .31 * folds + .22 * shimmer
    return image(heat, (outer + inner * .65 + satin + flare * .27) * fade,
                 [(60,33,109),(132,79,182),(198,146,243),(255,202,139),(255,251,220)])


def bard_rally(t):
    # Rising thermals break through the violet floor, illuminating a fan of pinions.
    phase = np.pi * 2 * t
    angle = np.arctan2(y, x)
    gust = field(4*x + np.sin(phase), 4*y - np.cos(phase))
    grain = field(14*x + 2*gust, 13*y - 2*gust)
    arc = .5 + .5*np.cos(5*angle - 12*r + phase + gust*2)
    eddy = .5 + .5*np.sin(r*18 - phase + 4*gust + grain)
    sweep = smooth((r - .35) * 3) * (.65*arc + .35*eddy)
    wind = np.exp(-((r - .91 + (gust-.5)*.16)/.084)**2)
    light = .06 + .44*sweep + .23*grain + wind*(.11+.23*arc)
    alpha = (.26 + .41*sweep + .16*eddy + wind*(.18+.26*arc)) * smooth((1-r)*29)
    quill = np.zeros_like(x)
    for i in range(4):
        u = (np.abs(x) - .05) / (.56 - .081*i)
        length = np.clip(u, 0, 1)
        path = .055 + .088*i - (.48 - .094*i)*length**1.7 - .06*length*np.sin(phase-i*.3)
        width = (.023 + .036*np.sin(length*np.pi)) * (1 - .1*i)
        plume = smooth((width - np.abs(y-path)) * 43 + .48) * smooth(u*13) * smooth((1-u)*12)
        quill = np.maximum(quill, plume)
    return image(light*(1-quill) + quill*(.94-.12*gust+.09*grain), alpha + .67*quill,
                 [(44,24,95),(104,64,169),(174,107,215),(234,182,242),(255,220,140),(255,252,227)])


def whisper_mist(t):
    phase = 2*np.pi*t
    swirl = np.arctan2(y, x) + r*1.7
    wisp = field(x*5 + .49*np.cos(phase), y*5 + .49*np.sin(phase))
    grain = field(14*x + 1.5*wisp, 14*y - wisp)
    light = .5 + .5*np.sin(5*swirl - phase + 4*wisp)
    veil = np.exp(-((r - .86 - .17*(wisp-.5))/.14)**2)
    foot = np.exp(-(r/.25)**2)
    return image(.21 + .36*light + .26*grain + .09*foot,
                 (.025 + veil*(.08+.38*light)*grain + .51*foot) * smooth((1-r)*24),
                 [(44,24,89),(91,54,139),(149,100,218),(213,168,255)])


def valor_resonance(t):
    angle = np.arctan2(y, x)
    grain = field(13*x + t*2, 13*y - t)
    ripple = np.clip(t*1.18, 0, 1)
    face = r - (.13 + .79*ripple) + .064*(grain-.5)
    crest = np.exp(-(face/.087)**2)
    brass = np.exp(-((face+.15)/.29)**2) * (.44 + .56*np.sin(9*angle + grain*4)**2)
    sparks = smooth((field(28*x, 31*y)-.61)*6) * np.exp(-((face+.06)/.19)**2)
    return image(.19 + .38*crest + .35*grain + .38*sparks,
                 (crest*.85 + brass*.55 + sparks*.5)*smooth((1-r)*23),
                 [(86,43,67),(170,78,70),(235,153,82),(255,224,155),(255,249,219)])


def terror_veil(t):
    phase = 2*np.pi*t
    twist = 3*np.arctan2(y, x) + 4*r - phase
    grain = field(16*x+2*np.cos(twist), 16*y+2*np.sin(twist))
    haze = field(6*x+np.cos(twist), 6*y+np.sin(twist))
    eddy = .5+.5*np.sin(twist + 6*haze)
    filament = np.exp(-((eddy-.76)/.19)**2) * grain
    return image(.13 + .42*filament + .33*haze + .22*grain,
                 (.26 + .43*haze + .50*filament)*smooth((1-r)*11),
                 [(17,9,42),(54,31,103),(132,75,177),(196,145,234),(226,220,255)])


def flourish(t, sweeping=False):
    # Wedge UV: u is reach, v is angle. The crest runs with the actual sword sweep.
    phase = min(1, t / .4)
    grain = field(u*24 - 2*t, v*31 + 4*t)
    fiber = field(u*73 + 9*t, v*56 - 2*t)
    behind = phase - v
    wake = smooth((behind + .09)*15) * np.exp(-np.maximum(behind, 0)*2.7)
    reach = .86 + .14*v + (grain-.5)*.11
    cut = np.exp(-((u-reach)/.105)**2)
    sparks = smooth((fiber-.62)*6) * np.exp(-((u-reach+.07)/.15)**2)
    light = .19 + .4*cut + .32*grain + .28*sparks
    afterglow = np.exp(-((u-reach+.13)/.16)**2) * (.2+.8*grain)
    density = wake*(cut*(.65+.63*grain) + sparks*.7 + afterglow*.45)
    if sweeping:
        # A second layer of displaced air surges outward behind the wider wake.
        front = .47 + .48*smooth(t*2.5) + .08*np.sin(v*13 + grain*3)
        gust = np.exp(-((u-front)/.18)**2)
        spread = smooth((phase+.14-v)*10)
        density += gust*spread*(.32+.88*grain)*(.65+.35*fiber)
        light += .19*gust + .12*sparks
    fade = 1 - smooth((t-.44)/.56)
    return image(light, density*fade*smooth((1-u)*26)*smooth(u*9),
                 [(55,38,66),(144,70,109),(225,113,147),(255,195,152),(255,249,216)]
                 if not sweeping else
                 [(63,33,53),(156,66,70),(231,111,61),(255,195,104),(255,249,211)])


def courage(t):
    # Interfering, uneven pressure fronts drag dust away from the bard.
    angle = np.arctan2(y, x)
    grain = field(x*16 - t*4, y*17 + t*3)
    dust = field(x*36 + np.cos(angle)*t*9, y*32 + np.sin(angle)*t*9)
    distance = r + .065*np.sin(angle*7 + grain*4) + .09*(grain-.5)
    front = .32 + .60*smooth(t*2.2)
    crest = np.exp(-((distance-front)/.106)**2)
    rebound = np.exp(-((distance-front+.19)/.15)**2)
    shimmer = .56 + .44*np.cos(angle*9 - r*13 + grain*4)
    flash = np.exp(-(r/.28)**2) * (1-smooth(t*6))
    flecks = smooth((dust-.65)*7) * np.exp(-((distance-front+.07)/.24)**2)
    return image(.22 + .37*crest + .2*grain + .24*flecks + .43*flash,
                 (crest*(.5+.63*shimmer) + rebound*.48*grain + flecks*.72 + flash)
                 * smooth((1-r)*18) * (1-smooth((t-.42)/.58)),
                 [(36,41,63),(102,76,102),(204,129,123),(255,206,137),(255,250,220)])


for name, draw in [('bard-flourish', flourish), ('bard-sweeping-flourish', lambda t: flourish(t, True)),
                   ('bard-courage', courage), ('valor-resonance', valor_resonance), ('terror-veil', terror_veil), ('bard-shelter', bard_shelter), ('bard-rally', bard_rally),
                   ('whisper-mist', whisper_mist), ('dragon-breath', breath),
                   ('ancient-dragon-breath', ancient_dragon_breath), ('fireball-burst', fireball),
                   ('meteor-impact', meteor), ('frost-nova', frost), ('wind-gust', gust),
                   ('dragon-wind-front', dragon_pressure_front),
                   ('dragon-impact-front', lambda t: dragon_pressure_front(t, True)),
                   ('wind-vortex', vortex), ('volcanic-eruption', eruption),
                   ('cold-cone', cold_cone), ('ion-trail', ion_trail),
                   ('grit-wave', grit_wave), ('arcane-refraction', arcane),
                   ('arcane-shield', shield_cone), ('life-transfer', transfer),
                   ('arcane-bind', bind), ('pounce-turf', pounce), ('roar-pressure', roar), ('root-bed', roots),
                   ('briar-bed', lambda t: roots(t, True)), ('spring-water', spring_field),
                   ('recovery-grove', grove_field), ('leaf-burst', leaf_burst),
                   ('scale-embers', scale_embers), ('chaos-tide', chaos_tide),
                   ('gravitic-tide', lambda t: chaos_tide(t, True)), ('wild-ward', wild_ward), ('hex-field', hex_field),
                   ('barbarian-rage', rage_heat), ('barbarian-leap', leap_dust), ('thunderous-leap', leap_thunder),
                   ('barbarian-whirlwind', axe_wind), ('cyclonic-fury', lambda t: axe_wind(t, True))]:
    atlas = np.zeros((SIZE * ROWS, SIZE * COLUMNS), dtype=np.uint8)
    for frame in range(COLUMNS * ROWS):
        col, row = frame % COLUMNS, frame // COLUMNS
        pixels, colors = draw(frame / (COLUMNS * ROWS - 1))
        atlas[row*SIZE:(row+1)*SIZE, col*SIZE:(col+1)*SIZE] = pixels
    result = Image.fromarray(atlas, mode='P')
    result.putpalette(np.tile(colors, (16, 1)).flatten().tolist())
    result.save(OUTPUT / f'{name}.png', optimize=True,
                transparency=bytes(np.repeat(np.arange(16) * 17, 16).tolist()))
