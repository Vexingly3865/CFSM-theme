<template>
  <!-- Edge-to-edge ink on a common canvas. Keep the upper-left portrait clear. -->
  <svg class="p5-wall-pattern" viewBox="0 0 1600 960" preserveAspectRatio="none"
    fill="currentColor" focusable="false">
    <g v-if="character === 'joker'">
      <path d="M0 537 51 643 13 612 380 706 75 688 126 735 0 695ZM0 921 629 768 450 840 979 753 424 960H0Z" />
      <path fill="var(--stage)" d="M0 861 439 769 297 824 694 746 0 935Z" />
      <path fill="#fff" d="M0 888 312 845 277 857 560 813 0 898ZM1600 137 1427 463 1547 295 1478 479 1600 215Z" />
      <path d="M1250 0H1600V89L1176 247 1495 65 930 203 1372 43Z" />
      <path d="m401 523 16 44 53-21-43 46 29 40-51-19-42 52 19-59-57-14 64-13Z" />
      <path fill="#fff" d="m403 555 8 24 26-10-21 22 14 19-24-9-21 25 10-29-28-6 31-6Z" />
    </g>
    <g v-else-if="character === 'panther'">
      <path d="M-25 483Q60 677 470 484 217 671 72 615L198 712 0 658Z" />
      <path fill="none" stroke="currentColor" stroke-width="16"
        d="M-30 965C339 798 608 900 532 747 478 638 406 782 548 841S1369 906 1614 515" />
      <path d="M405 679C359 614 310 553 379 545 412 541 419 579 419 579 498 487 532 598 405 679Z" />
      <path fill="#fff" d="M413 644Q335 546 382 558 399 561 413 591 457 542 466 571 474 598 413 644" />
      <path d="M1594 0Q1232 155 970 663 1260 195 1600 124ZM1600 205Q1250 361 1137 735 1287 414 1600 320Z" />
    </g>
    <g v-else-if="character === 'fox'">
      <path d="M122 153A86 86 0 1 1 36 56 73 73 0 0 0 122 153" fill="#ffebc4" />
      <g fill="none" stroke="currentColor">
        <path v-for="i in 8" :key="i" :transform="'translate(0 ' + i * 15 + ')'"
          d="M-24 655Q116 514 307 665T703 649 1090 543 1640 238" :stroke-width="i === 1 ? 13 : 3" />
        <circle cx="1490" cy="158" r="297" stroke-width="73" stroke-dasharray="613 10 125 130" />
        <circle cx="1490" cy="158" r="221" stroke-width="5" />
      </g>
      <path d="M0 938Q238 818 485 875T965 842Q550 945 466 921T0 974Z" fill="#b6fcff" />
    </g>
    <g v-else-if="character === 'queen'">
      <g stroke="currentColor" fill="none" transform="translate(-78 632) rotate(20)">
        <circle r="192" stroke-width="49" stroke-dasharray="40 20.32" />
        <circle r="157" stroke-width="5" />
        <circle r="130" stroke-width="23" stroke-dasharray="5 12" />
      </g>
      <path d="M-40 903 355 819 612 520 1282 344 1600 0V95L1323 387 640 560 375 858 0 940Z" />
      <path d="M1264 458 1600 147V176L1280 468ZM0 962 444 864 387 960Z" fill="#efffff" />
      <path v-for="i in 6" :key="i" :transform="'translate(' + i * 62 + ' ' + (-i * 13) + ')'"
        d="m9 930 26-45 40-8-28 47Z" fill="var(--stage)" />
    </g>
    <g v-else-if="character === 'oracle'">
      <g stroke="currentColor" fill="none">
        <circle cx="464" cy="602" r="96" stroke-width="7" stroke-dasharray="1 10" />
        <circle cx="464" cy="602" r="81" stroke-width="2" />
        <circle cx="464" cy="602" r="67" stroke-width="10" stroke-dasharray="75 12 51 15" />
        <path d="M0 498H41L130 587H245L312 520H408M0 885H75L124 934H382L711 605H1256L1600 261" stroke-width="5" />
        <path v-for="i in 6" :key="i" :transform="'translate(0 ' + i * 11 + ')'"
          d="M0 516H41L130 605H208L398 795H493L727 561H1240L1600 201" stroke-width="2" />
        <path d="M0 119H85L122 82H349M1355 0V92L1174 273H934L708 499" stroke-width="3" />
      </g>
      <path d="M0 903H50L90 943H257V960H0ZM1506 0V137H1587V0ZM408 513H422V527H408Z" />
    </g>
    <g v-else-if="character === 'skull'">
      <path d="M-60 470 221 617 130 596 209 728 0 614 81 635ZM0 891 618 714 427 835 1048 700 368 960H0Z" />
      <path d="M0 911 451 803 319 885 591 838 209 937 369 847Z" fill="var(--stage)" />
      <path d="M1600 73 995 482 1438 326 843 959 1600 389 1199 552Z" />
      <path d="M490 457 337 609 427 577 345 717 508 524 423 555Z" fill="#fff" />
    </g>
    <g v-else-if="character === 'mona'">
      <circle cx="-8" cy="825" r="238" />
      <circle cx="1470" cy="34" r="244" fill="none" stroke="currentColor" stroke-width="89" />
      <circle cx="1548" cy="537" r="67" fill="none" stroke="#fff" stroke-width="8" />
      <g v-for="(pose, i) in paws" :key="i" :transform="pose" fill="#ffe16a">
        <path d="M-41 24Q0-49 41 24Q56 53 0 44Q-56 53-41 24" />
        <ellipse v-for="angle in [-60,-20,20,60]" :key="angle" :transform="'rotate(' + angle + ')'"
          cy="-48" rx="12" ry="17" />
      </g>
      <path d="M50 955Q451 751 628 814 451 792 208 960Z" fill="#fff" />
    </g>
    <g v-else-if="character === 'crow'">
      <g fill="none" stroke="currentColor">
        <path v-for="i in 5" :key="i" :transform="'translate(0 ' + i * 17 + ')'"
          d="M-80 768 262 939 1255 21 1680 448" :stroke-width="i === 3 ? 11 : 2" />
        <path d="m12 53 121 121L12 295Z M424 591 468 486 512 591 468 696Z" stroke-width="4" />
      </g>
      <path d="m444 590 24-66 24 66-24 69ZM0 487Q174 566 202 745L90 658 135 713 29 652 60 693 0 682Z" />
    </g>
    <g v-else-if="character === 'noir'" fill="none" stroke="currentColor">
      <path d="M-40 943Q356 827 372 635C390 403 682 585 492 628 446 640 432 600 468 588M1577 0Q1351 530 712 757" stroke-width="8" />
      <g v-for="(pose,i) in flowers" :key="i" :transform="pose" stroke-width="3">
        <path v-for="n in 12" :key="n" :transform="'rotate(' + n * 30 + ')'"
          d="M0 0Q-55-86 0-116Q55-86 0 0Z" />
        <circle r="30" fill="currentColor" />
        <circle r="134" stroke-dasharray="3 8" stroke-width="8" />
      </g>
    </g>
    <g v-else-if="character === 'violet'">
      <path d="M0 470C128 740 522 475 504 679S253 795 361 685 1385 545 1600 5V158C1166 775 397 560 367 744 348 856 575 572 392 618S104 712 0 620Z" />
      <path d="M0 917C430 779 461 1064 1098 729 462 1168 341 815 0 976Z" fill="#ffcacc" />
      <path v-for="(pose,i) in petals" :key="i" :transform="pose" fill="#ffddd3"
        d="M0 0Q-52-15-32-65L-14-45-8-70Q24-37 0 0Z" />
    </g>
  </svg>
</template>

<script setup>
defineProps({ character: { type: String, required: true } });
const paws = ['translate(430 588) rotate(22)', 'translate(359 480) scale(.55)', 'translate(58 118) rotate(-40) scale(.67)'];
const flowers = ['translate(30 620)', 'translate(414 935) scale(.76)', 'translate(1509 297) scale(2.8)'];
const petals = ['translate(91 183) rotate(-8)', 'translate(43 248) rotate(25) scale(.5)',
  'translate(407 566) rotate(72)', 'translate(110 709) rotate(-45)', 'translate(396 892) rotate(-25)'];
</script>
