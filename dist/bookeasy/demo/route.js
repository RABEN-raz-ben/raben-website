const plan = new URLSearchParams(window.location.search).get("plan");
if (plan === "basic") window.location.replace("/assets/projects/bookeasy/demo/");
if (plan === "premium") window.location.replace("/bookeasy/wash/");
