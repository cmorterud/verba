#!/usr/bin/env python3
# Verba. Copyright (C) 2026 cmorterud. SPDX-License-Identifier: GPL-3.0-or-later
# For each word the popup gives two senses, how many of its Vulgate verses use each sense's English in the
# Douay-Rheims. Run tools/douay/build.sh first (it writes aligned.json).
#   python3 tools/audit/recount.py [workdir]
# A verse counts for a sense if any of its English words appears anywhere in the verse, so common words
# ("by", "of", "made") are overcounted, and one verse can count for two senses.
import json,re,sys
WORK=sys.argv[1] if len(sys.argv)>1 else "/tmp/douay-work"
A=json.load(open(WORK+"/aligned.json"))
# entry id in data.json -> one pattern per sense
P={2:[r"by",r"from",r"of"],5:[r"by",r"from",r"of"],196:[r"by",r"from"],1915:[r"equal\w*|even|level",r"just\w*|right\w*"],2076:[r"ages?",r"lifetime"],3483:[r"beasts?",r"(living )?creatures?|living",r"animals?"],
3548:[r"wink\w*|beckon\w*",r"consent\w*"],3605:[r"before",r"in front",r"in the (sight|presence)"],7235:[r"cut\w*|hew\w*",r"kill\w*|sl[ae][iwy]\w*|murder\w*",r"beat\w*|str[iu]\w*k\w*|scourg\w*",r"f[ae]ll\w*"],8816:[r"riches|wealth|revenue\w*|substance",r"tribute|census|enrol\w*|number\w*|penny"],
9686:[r"about",r"around|round about",r"concern\w*",r"near|by|with|towards?"],11320:[r"battle|fight|fought|join\w*",r"commit\w*",r"entrust\w*|deliver\w*"],11631:[r"comprehend\w*|underst\w*",r"t[ao]k\w*|apprehend\w*|seiz\w*|overt\w*|caught|catch\w*|laid hold"],
15328:[r"decree\w*",r"determin\w*|decid\w*|resolv\w*",r"judg\w*"],15994:[r"sh[eo]w\w*",r"point\w*"],17359:[r"disciplin\w*|correct\w*|chastis\w*",r"instruct\w*|teach\w*|doctrine|learn\w*",r"knowledge"],
19899:[r"feign\w*|dissembl\w*|pretend\w*|devis\w*",r"form\w*|fashion\w*|ma[dk]e\w*|fram\w*|mould\w*"],20916:[r"griev\w*|sore\w*",r"violent\w*",r"great\w*|much"],21987:[r"unclean\w*",r"filth\w*",r"dirt\w*"],22027:[r"command\w*|order\w*",r"rul\w*|reign\w*|govern\w*"],
22216:[r"vain|vanit\w*",r"empty|void"],22664:[r"br\w+ght? (\w+ ){0,8}(up)?on|bring\w* (\w+ ){0,8}(up)?on|over",r"br\w+ (\w+ ){0,6}in(to)?|le[ad]d?\w* in"],23762:[r"seiz\w*|usurp\w*",r"f[ae]ll\w* upon",r"enter\w*|invad\w*"],
26134:[r"appeas\w*",r"soft\w*|mitigat\w*|allay\w*"],28891:[r"perfect\w*",r"finish\w*|complet\w*|end\w*",r"accomplish\w*|perform\w*|execut\w*"],29021:[r"continu\w*|last\w*|endur\w*",r"remain\w*|abid\w*|stay\w*"],
32507:[r"behind",r"back\w*"],33964:[r"seal\w*",r"sign\w*|mark\w*"],35626:[r"boards?|planks?",r"tables?|tablets?"],37070:[r"until|till",r"even|as far as|unto|to the"],37143:[r"idle",r"empt\w*"],37226:[r"vanit\w*|vain",r"empt\w*"],37759:[r"rods?",r"sceptre\w*",r"staff|staves",r"sprout\w*|branch\w*|twig\w*|shoot"],
23402:[r"present|at hand|near|instant\w*",r"press\w*|pursu\w*|earnest"]}
D=json.load(open("data.json"))["e"]
for i,ps in P.items():
    hs=[v["en"] for v in A if any(r and r.get("id")==i for _,r in v["w"])]
    n=[sum(bool(re.search(r"\b(?:%s)\b"%p,h,re.I)) for h in hs) for p in ps]
    none=sum(not any(re.search(r"\b(?:%s)\b"%p,h,re.I) for p in ps) for h in hs)
    print(D[i][0][0],D[i][1],"verses",len(hs),"|",", ".join(f"{p}: {k}" for p,k in zip(ps,n)),"| neither:",none)
