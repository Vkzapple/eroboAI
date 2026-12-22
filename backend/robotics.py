"""Bilingual robotics categories. Match whole title terms, independent of query spelling."""

import re

# Indonesian label, English label, Crossref query, extra aliases, title pattern
CATEGORIES = [
    (
        "Sumobot",
        "Sumobot",
        "sumo robot",
        "robot sumo|sumo|mini sumo|sumo bot|sumo robotics",
        r"sumo[- ]?(?:bot|robot)s?|(?:mini[- ]?)?sumo.*robot\w*|robot\w*.*sumo",
    ),
    (
        "Humanoid",
        "Humanoid",
        "humanoid robot",
        "robot humanoid|biped",
        r"humanoids?|biped(?:al)? robots?",
    ),
    (
        "Robot sepak bola",
        "Robot soccer",
        "robot soccer",
        "soccer|soccer robot|sepak bola|robot football",
        r"robocup\w*|soccer.*robot\w*|robot\w*.*(?:soccer|football|sepak bola)|football robots?",
    ),
    ("RoboCup", "RoboCup", "RoboCup", "robo cup", r"robo[- ]?cup\w*"),
    ("Rover", "Rover", "Mars rover", "robot rover|lunar rover|rover robot", r"rovers?"),
    (
        "Pengikut garis",
        "Line follower",
        "line follower robot",
        "line following|line tracer|robot line follower|line following robot",
        r"line[- ](?:follow\w*|trac\w*)",
    ),
    (
        "Robot labirin",
        "Micromouse",
        "micromouse",
        "maze robot|maze solver|micro mouse",
        r"micro[- ]?mouse|maze.*robot\w*|robot\w*.*maze",
    ),
    (
        "Robot penyelamat",
        "Rescue",
        "rescue robot",
        "search and rescue|robot rescue",
        r"rescue.*robot\w*|robot\w*.*rescue",
    ),
    (
        "Pemadam api",
        "Firefighting",
        "fire fighting robot",
        "firefighter|fire fighting|robot pemadam api",
        r"fire.*robot\w*|robot\w*.*fire\w*",
    ),
    (
        "Drone",
        "Drone",
        "drone navigation",
        "uav|quadcopter|drone robot",
        r"drones?|uavs?|quad(?:copter|rotor)s?|unmanned aerial vehicles?",
    ),
    (
        "Bawah air",
        "Underwater",
        "underwater robot",
        "auv|rov|robot bawah air",
        r"underwater (?:robot\w*|vehicles?)|auvs?|rovs?|subsea robots?",
    ),
    (
        "Robot beroda",
        "Mobile robots",
        "mobile robotics",
        "mobile robot|robot mobile|amr|agv",
        r"mobile robot\w*|wheeled robot\w*|agvs?|automated guided vehicles?",
    ),
    (
        "Robot berkaki",
        "Legged robots",
        "quadruped robot",
        "quadruped|hexapod|robot dog|legged robot",
        r"quadruped\w*|hexapods?|legged robots?|robot dogs?",
    ),
    (
        "Lengan robot",
        "Robot arms",
        "robotic arm",
        "robot arm|manipulator|arm robot",
        r"robot\w* (?:arms?|manipulators?)|manipulator robots?",
    ),
    (
        "Industri",
        "Industrial",
        "industrial robots",
        "robot industri|industrial robot",
        r"industrial robot\w*|robot\w*.*manufacturing",
    ),
    (
        "Kolaboratif",
        "Cobots",
        "collaborative robots",
        "cobot|collaborative robot",
        r"cobots?|collaborative robot\w*|human[- ]robot collaboration",
    ),
    (
        "Kawanan robot",
        "Swarm",
        "swarm robotics",
        "swarm robot|multi robot|robot swarm",
        r"swarm robot\w*|robot\w* swarms?|multi[- ]robot\w*",
    ),
    ("Robot lunak", "Soft robotics", "soft robotics", "soft robot", r"soft robot\w*"),
    (
        "Medis",
        "Medical",
        "medical robots",
        "medical robot|robot medis|surgical robot",
        r"medical robot\w*|surgical robot\w*|robot\w*.*surger\w*",
    ),
    ("Eksoskeleton", "Exoskeleton", "robotic exoskeleton", "exoskeleton robot", r"exoskeletons?"),
    (
        "Robot pertanian",
        "Agricultural",
        "agricultural robot",
        "farming robot",
        r"agricultur\w* robot\w*|farm\w* robot\w*|robot\w*.*harvest\w*",
    ),
    ("Robot sosial", "Social robots", "social robots", "social robot", r"social\w* robot\w*"),
    (
        "Robot edukasi",
        "Educational",
        "educational robotics",
        "educational robot",
        r"educational robot\w*|robot\w*.*education",
    ),
    (
        "Robot mikro",
        "Microrobots",
        "microrobots",
        "micro robot|nanobot|microrobot",
        r"(?:micro|nano)[- ]?(?:bot|robot)\w*",
    ),
    (
        "Navigasi SLAM",
        "SLAM",
        "robot SLAM",
        "slam robot",
        r"slam|simultaneous localization and mapping",
    ),
]
GROUPS = [{"id": id_, "en": en, "query": q} for id_, en, q, _, _ in CATEGORIES]
NAMES = {
    key.lower(): q
    for id_, en, q, aliases, _ in CATEGORIES
    for key in [id_, en, q, *aliases.split("|")]
}
NAMES.update(
    dict.fromkeys(["robot", "robots", "robotika", "robotik", "robotics", "robotic"], "robotics")
)
PATTERNS = {q: rf"(^|[^a-z0-9])({pattern})([^a-z0-9]|$)" for _, _, q, _, pattern in CATEGORIES}
PATTERNS["robotics"] = (
    r"(^|[^a-z0-9])(robot\w*|" + "|".join(c[-1] for c in CATEGORIES) + r")([^a-z0-9]|$)"
)


def matches(query, title):
    return re.search(PATTERNS[query], title.lower()) is not None
