if [ -d "./OneForAll" ]; then
    echo "OneForAll already exists."
else
    git clone https://github.com/shmilylty/OneForAll.git
fi

cd OneForAll/
python3 -m pip install -U pip setuptools wheel
pip3 install -r requirements.txt 

python3 oneforall.py --target cloudimg.io --valid=True run  

lines=$(find ./OneForAll/results/ -name "*.csv")

tmp=""
while IFS= read -r line; do
    [[ -n "$line" ]] && tmp=$line
done <<< "$lines"

cp $tmp "./oneforall.csv"

awk -F, '$3 == "1" {print $6}' oneforall.csv | sort | uniq > oneforall.txt