const plan = new URLSearchParams(window.location.search).get("plan");
if (["basic","plus","premium"].includes(plan)) location.replace("/b/"+plan);
