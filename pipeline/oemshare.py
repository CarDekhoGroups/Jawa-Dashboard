"""Reference figures for the New view's City Tiers, OEM Share and Monthly Summary tabs (moved over from the Old view).

This repo is public, so no figure is written here: dealer tiers / OEM contribution come from the private dealer list, the OEM model mix from
the private Old-view script (app.js) and CLPL's totals from Vahan (older months: clpl_retails.json). They reach the page only inside the payload, behind sign-in.
"""
import re

from payload import normalize_city

TIER_KEYS = ['Top_40_Cities', 'Next_40_Cities', 'ROI']


def _js_numbers(app, name):
    """{'Jawa 350': 2.2, ...} from `const <name> = { 'Jawa 350':2.2, ... };`"""
    m = re.search(r'const ' + name + r'\s*=\s*\{(.*?)\}', app, re.S)
    if not m: raise RuntimeError(f'{name} not found in the Old view script')
    return {k: float(v) for k, v in re.findall(r"'([^']+)'\s*:\s*([\d.]+)", m.group(1))}


def build_oem(dealer_meta, cities, tier_of, app, clpl, clpl_part=None):
    """dealer_meta: [name, city, state, city tier, OEM tier or None, OEM contribution 0..1] per dealer code; cities: payload city names;
    tier_of: city -> segment name (segments.tier_lookup), for cities that are not in the dealer list."""
    tidx = {k: i for i, k in enumerate(TIER_KEYS)}
    seg = {'Top 40 Cities': 0, 'Next 40 Cities': 1, 'Rest of India': 2}
    ctier, dealers = {}, {}
    for name, city, _st, ct, tier, share in dealer_meta:
        c = normalize_city(city)
        ctier[c] = min(ctier.get(c, 2), tidx.get(ct, 2))
        k = (c, (name or '').strip() or 'Unknown')
        d = dealers.setdefault(k, ['', 0.0, 0.0])          # one dealer can have several codes: add the shares, keep the main code's tier
        if tier and (not d[0] or (share or 0) > d[2]): d[0], d[2] = tier, share or 0
        d[1] += share or 0
    for c in cities: ctier.setdefault(c, seg[tier_of(c)])
    split = re.search(r'const OEM_SPLIT_MONTH\s*=\s*"([^"]+)"', app)
    return {'city_tier': ctier, 'dealers': [[c, n, t, round(s, 8)] for (c, n), (t, s, _m) in dealers.items()],
            'model_now': _js_numbers(app, 'OEM_MODEL_SHARE_NUM'), 'model_pre': _js_numbers(app, 'OEM_PRE_JAN_VOLUME'),
            'split': split.group(1) if split else "Jan'26",
            'tier_target': [_js_numbers(app, 'TIER_TARGET_RETAIL_SHARE').get(k) for k in TIER_KEYS], 'clpl': clpl,
            'clpl_part': clpl_part}          # month Vahan covers only in part: total so far, no contribution % yet
