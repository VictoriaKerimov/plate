"""Run with: python -m unittest discover scripts/tests"""
import gzip, io, json, os, sys, tempfile, unittest, zipfile
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import build_food_db as B

def csvtext(rows):
    out = io.StringIO()
    import csv
    w = csv.writer(out); [w.writerow(r) for r in rows]
    return out.getvalue()

def make_zip(path):
    with zipfile.ZipFile(path, 'w') as z:
        d = 'FoodData_Central_sr_legacy_food_csv_2018-04/'
        z.writestr(d + 'food.csv', csvtext([['fdc_id', 'data_type', 'description', 'food_category_id', 'publication_date'],
            ['1', 'sr_legacy_food', 'Chicken, broilers or fryers, breast, meat only, cooked, roasted', '5', ''],
            ['2', 'sr_legacy_food', 'Chicken, broilers or fryers, breast, meat only, raw', '5', ''],
            ['3', 'sr_legacy_food', 'Rice, white, long-grain, regular, cooked', '20', ''],
            ['4', 'sr_legacy_food', 'Babyfood, cereal, rice', '3', ''],
            ['5', 'branded_food', 'Some brand chips', '25', ''],
            ['6', 'sr_legacy_food', 'Chicken, broilers or fryers, breast, meat only, cooked, braised', '5', '']]))
        z.writestr(d + 'food_category.csv', csvtext([['id', 'code', 'description'], ['5', '0500', 'Poultry Products'], ['20', '2000', 'Cereal Grains and Pasta'], ['3', '0300', 'Baby Foods']]))
        z.writestr(d + 'measure_unit.csv', csvtext([['id', 'name'], ['1000', 'cup'], ['9999', 'undetermined']]))
        z.writestr(d + 'food_nutrient.csv', csvtext([['id', 'fdc_id', 'nutrient_id', 'amount'],
            ['1', '1', '1008', '165'], ['2', '1', '1003', '31.02'], ['3', '1', '1004', '3.57'], ['4', '1', '1005', '0'],
            ['5', '3', '1008', '130'], ['6', '3', '1003', '2.69'], ['7', '3', '1004', '0.28'], ['8', '3', '1005', '28.17'], ['9', '3', '1079', '0.4'],
            ['10', '2', '1008', '120'], ['11', '4', '1008', '400'], ['12', '6', '1008', '160']]))
        z.writestr(d + 'food_portion.csv', csvtext([['id', 'fdc_id', 'seq_num', 'amount', 'measure_unit_id', 'portion_description', 'modifier', 'gram_weight'],
            ['1', '1', '1', '0.5', '9999', '', 'breast, bone and skin removed', '86'],
            ['2', '1', '2', '1', '1000', '', 'chopped or diced', '140'],
            ['3', '3', '1', '1', '1000', '', '', '158']]))

class BuildTest(unittest.TestCase):
    def test_build(self):
        with tempfile.TemporaryDirectory() as t:
            zp, out = os.path.join(t, 'sr.zip'), os.path.join(t, 'foods.json.gz')
            make_zip(zp)
            B.main(['--zips', zp, '--out', out])
            doc = json.loads(gzip.open(out).read())
            names = {r[1]: r for r in doc['foods']}
            self.assertIn('Chicken breast, cooked', names)
            self.assertIn('White rice, long-grain, cooked', names)
            self.assertEqual(len(doc['foods']), 2)          # raw chicken, baby food, branded and the braised duplicate are gone
            ch = names['Chicken breast, cooked']
            self.assertEqual(ch[4], 165)
            self.assertEqual(doc['cats'][ch[3]], 'poultry')
            self.assertIn([0.5, 'breast', 86.0], ch[10])
            self.assertIn([1.0, 'cup', 140.0], ch[10])

    def test_friendly(self):
        self.assertEqual(B.friendly('Chicken, broilers or fryers, breast, meat only, cooked, roasted'), 'Chicken breast, cooked')
        self.assertEqual(B.friendly('Cheese, cheddar'), 'Cheddar cheese')

if __name__ == '__main__':
    unittest.main()
