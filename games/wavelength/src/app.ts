import P5 from "p5";
import "p5/lib/addons/p5.dom";
import {
    ARCH_MAP,
    ARCH_WIDTH,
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
        p5.text(`${i + 1}`, 0, 0);
        p5.pop();

        p5.rotate(ARCH_WIDTH);
    }
    p5.pop();
    p5.fill("white");
};

const sketch = (p5: P5) => {
    let cumulativeRotation = 0;

    p5.setup = () => {
        const canvas = p5.createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
        p5.angleMode(p5.DEGREES);

        canvas.parent("app");

        p5.background("gray");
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

        p5.push();
        p5.circle(cx, CANVAS_HEIGHT, 600);
        p5.translate(cx, CANVAS_HEIGHT);
        p5.rotate(cumulativeRotation);
        drawArches(p5);
        p5.rotate(180);
        drawArches(p5);
        p5.pop();
    };
};

new P5(sketch);
