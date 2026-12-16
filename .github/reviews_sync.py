# Copies the latest /vouch reviews from the Discord bot into the site (data/reviews.json and the
# review count and rating shown on every page). Run by .github/workflows/reviews.yml.
import json, pathlib, re, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
req = urllib.request.Request('https://plasma-bot-production.up.railway.app/api/vouches', headers={'User-Agent': 'hanzo-site-reviews'})
live = json.load(urllib.request.urlopen(req, timeout=30))
if not isinstance(live.get('reviews'), list) or not live['reviews']:
    sys.exit('bot returned no reviews; leaving the site as it is')

revs = [{'id': r['n'], 'stars': r['stars'], 'text': r['message'].strip(), 'username': r['username'], 'avatar': r.get('avatar') or '',
         'created': int(r['at'] / 1000), 'product_id': None} for r in live['reviews'] if (r.get('message') or '').strip()]
revs.sort(key=lambda r: -r['created'])
data = {'reviews': revs, 'count': live['total'], 'average': round(live['average'], 2), 'can_review': False}
(ROOT / 'data/reviews.json').write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')

rating = f"{data['average']:.1f}/5"
for page in ROOT.glob('*.html'):
    h = page.read_text(encoding='utf-8')
    new = re.sub(r'<strong>\d+</strong><span>REVIEWS</span>', f"<strong>{data['count']}</strong><span>REVIEWS</span>", h)
    new = re.sub(r'<strong>[\d.]+/5</strong><span data-i18n="hero.rating">', f'<strong>{rating}</strong><span data-i18n="hero.rating">', new)
    if new != h: page.write_text(new, encoding='utf-8', newline='\n')
print('reviews:', data['count'], 'rating:', rating, 'newest:', revs[0]['id'])
