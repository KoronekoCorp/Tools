lines=$(find ./OneForAll/results/ -name "*.csv")

tmp=""
while IFS= read -r line; do
    [[ -n "$line" ]] && tmp=$line
done <<< "$lines"

cp $tmp "./oneforall.csv"

awk -F, '$3 == "1" {print $6}' oneforall.csv | sort | uniq > oneforall.txt

