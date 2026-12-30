---
layout: page
title: "Coffee cost per cup calculator"
breadcrumb: "Cost per cup"
parent: "Bean"
parent_url: /bean
image: "/bean/guides/price-line.png"
description: "Work out what a bag of coffee costs per cup and per 100 g, so you can compare bags of different sizes. Works in grams or ounces."
app_id: 6821039584
---

<style>
  #content table { border-collapse: collapse; margin: 1rem 0; width: 100%; }
  #content table th, #content table td { border: 1px solid rgba(0,0,0,.12); padding: .5rem .75rem; text-align: left; vertical-align: top; }
  #content table th { background: rgba(23,151,99,.08); }
  #content h2 { margin-top: 2rem; }
  #content figure.shot { margin: 1.25rem 0; max-width: 520px; }
  #content figure.shot img { display: block; width: 100%; height: auto; border-radius: 14px; border: 1px solid rgba(0,0,0,.1); }
  #content figure.shot.narrow { max-width: 340px; }
  #content figure.shot figcaption { font-size: .9rem; opacity: .7; margin-top: .4rem; }
  #calc { background: rgba(23,151,99,.06); border: 1px solid rgba(0,0,0,.12); border-radius: 12px; padding: 1rem 1.25rem; max-width: 520px; }
  #calc label { display: block; margin-bottom: .75rem; }
  #calc input, #calc select { font: inherit; padding: .35rem .5rem; border: 1px solid rgba(0,0,0,.3); border-radius: 6px; width: 7rem; }
  #calc select { width: auto; }
  #calc output { display: block; font-size: 1.1rem; margin-top: .35rem; }
  #calc output strong { font-size: 1.35rem; }
</style>

Coffee comes in 250 g bags, 12 oz bags, one pound bags and kilos, which
makes prices hard to compare. Two numbers sort it out: the price per
100 g, and the price of the coffee in one cup.

<div id="calc">
  <label>Bag price <input id="c-price" type="number" min="0" step="0.01" value="21.50" inputmode="decimal"></label>
  <label>Bag size <input id="c-size" type="number" min="0" step="1" value="250" inputmode="decimal">
    <select id="c-unit"><option value="1">grams</option><option value="28.3495">ounces</option></select></label>
  <label>Coffee per cup <input id="c-dose" type="number" min="0" step="0.5" value="18" inputmode="decimal"> grams</label>
  <output id="c-out" aria-live="polite"></output>
</div>

<script>
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function money(n) { return n.toFixed(2); }
  function update() {
    var price = parseFloat($("c-price").value), size = parseFloat($("c-size").value) * parseFloat($("c-unit").value), dose = parseFloat($("c-dose").value);
    if (!(price >= 0) || !(size > 0) || !(dose > 0)) { $("c-out").textContent = "Enter a price, a bag size and a dose."; return; }
    var per100 = price / size * 100, perCup = price / size * dose, cups = Math.floor(size / dose);
    $("c-out").innerHTML = "<strong>" + money(perCup) + "</strong> per cup<br><strong>" + money(per100) + "</strong> per 100 g<br>" + cups + " cups in the bag";
  }
  ["c-price", "c-size", "c-unit", "c-dose"].forEach(function (id) { $(id).addEventListener("input", update); });
  update();
})();
</script>

The amounts are in whatever currency you typed the price in.

## How much coffee is in a cup

| Brew | Typical dose |
| --- | --- |
| Espresso, double shot | 18 g |
| Pour over or AeroPress, one mug | 15 g |
| French press, 500 mL | 30 g |
| Drip machine, per mug | 15 g |

Use your own number if you weigh your coffee.

## The sums

- Price per 100 g = price &divide; bag size in grams &times; 100
- Price per cup = price &divide; bag size in grams &times; grams per cup
- 12 oz is 340 g, and 1 lb is 454 g

A $21.50 bag of 250 g is $8.60 per 100 g. At 18 g a shot that is $1.55
a cup, and the bag makes 13 of them.

An $18 bag of 12 oz is $5.29 per 100 g, or 95 cents for the same shot.

## Per 100 g is the fair comparison

A bag that looks cheap can be the expensive one once you account for
its size. Per 100 g puts a 250 g bag, a 12 oz bag and a kilo on the
same footing, the way a supermarket shelf label does.

Price is only half of it. Whether a dearer bag was worth it depends on
how it tasted, which is what a
[tasting journal](/bean/coffee-tasting-journal) is for. And a bag you
open too early or too late is money wasted, so check
[how long to rest it](/bean/coffee-rest-time).

<figure class="shot">
  <img src="/bean/guides/price-line.png" loading="lazy" alt="The top of a review in Bean, rated 4.75, reading 9 days off roast, 24 dollars, 250 grams, 9 dollars 60 per 100 grams.">
  <figcaption>Bean works out the price per 100 g from the bag's price and size.</figcaption>
</figure>

[Bean](/bean) is our coffee journal. Enter the price and size when you
add a bag and it shows the price per 100 g next to your rating, so you
can see whether the expensive bags were the ones you liked.

{% include app-cta.html app="bean" %}
