import sys
import os


sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))


import format_json
import check_db

def test_format_json_exists():
   
    assert format_json is not None

def test_check_db_exists():

    assert check_db is not None