import P5 from "p5";
import "p5/lib/addons/p5.dom";
import {
    ARCH_MAP,
    ARCH_WIDTH,
    ARROW_BASE_WIDTH,
    ARROW_HEIGHT,
    CANVAS_HEIGHT,
    CANVAS_WIDTH,
    LABEL_INSET,
    WHEEL_DIAMETER,
    cx,
    cy,
} from "./constants";

// @ts-ignore
import "./styles.scss";

const drawArches = (p5: P5) => {
    p5.push();
    for (let i = 0; i < 5; i++) {
        p5.fill(ARCH_MAP[i]);
        p5.arc(0, 0, WHEEL_DIAMETER, WHEEL_DIAMETER, 0, ARCH_WIDTH);

        p5.push();
        p5.rotate(ARCH_WIDTH / 2);
        p5.translate(WHEEL_DIAMETER / 2 - LABEL_INSET, 0);
        p5.rotate(90);
        p5.fill("black");
        p5.textAlign(p5.CENTER, p5.CENTER);
        p5.text(`${2 + Math.min(i, 4 - i)}`, 0, 0);
        p5.pop();

        p5.rotate(ARCH_WIDTH);
    }
    p5.pop();
    p5.fill("white");
};

const drawArrow = (p5: P5) => {
    p5.push();
    p5.translate(cx, CANVAS_HEIGHT);

    p5.fill(200, 0, 0);
    p5.noStroke();

    p5.triangle(
        -ARROW_BASE_WIDTH / 2,
        0,
        ARROW_BASE_WIDTH / 2,
        0,
        0,
        -ARROW_HEIGHT
    );

    p5.fill(50, 50, 50);
    p5.circle(0, 0, ARROW_BASE_WIDTH * 1.5);

    p5.pop();
};

const sketch = (p5: P5) => {
    let cumulativeRotation = 0;
    let hideLabels = false;

    p5.setup = () => {
        const canvas = p5.createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
        p5.angleMode(p5.DEGREES);

        const checkbox = p5.createCheckbox("Hide Labels", hideLabels);
        checkbox.position(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
        checkbox.mouseClicked(() => (hideLabels = !hideLabels));

        canvas.parent("app");
    };

    p5.draw = () => {
        p5.background("gray");
        p5.resetMatrix();

        if (p5.mouseIsPressed && p5.mouseButton === p5.LEFT) {
            const prevAngle = p5.atan2(p5.pmouseY - cy, p5.pmouseX - cx);
            const currAngle = p5.atan2(p5.mouseY - cy, p5.mouseX - cx);
            const delta = currAngle - prevAngle;
            cumulativeRotation += delta;
        }

        // Draw the wheel base
        p5.push();
        p5.translate(cx, CANVAS_HEIGHT);
        p5.fill("black");
        p5.circle(0, 0, WHEEL_DIAMETER * 1.05);
        p5.pop();

        // Draw the rotating wheel
        p5.push();
        p5.circle(cx, CANVAS_HEIGHT, 600);
        p5.translate(cx, CANVAS_HEIGHT);
        p5.rotate(cumulativeRotation);
        drawArches(p5);
        p5.rotate(180);
        drawArches(p5);
        p5.pop();

        if (hideLabels) {
            p5.push();
            p5.translate(cx, CANVAS_HEIGHT);
            p5.fill("black");
            p5.circle(0, 0, WHEEL_DIAMETER * 1.05);
            p5.pop();
        }

        drawArrow(p5);
    };
};

new P5(sketch);
