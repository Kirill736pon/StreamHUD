import sys
import os

def test_simple_check():
    assert 1 + 1 == 2

def test_project_structure():

    assert os.path.exists(os.path.dirname(__file__))