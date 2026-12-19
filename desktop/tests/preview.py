"""用 Python Playwright 和 Chrome 检查离线预览。仅在临时浏览器中使用虚构名单。"""
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def controls_layout(page):
    # 用布局尺寸排除鼠标悬浮、按下时的视觉缩放。
    return page.evaluate("""() =>
        ['.options', '#mode', '.options .primary:not([hidden])', '.secondaries'].map(selector => {
            const el = document.querySelector(selector);
            return [el.offsetLeft, el.offsetWidth, el.offsetTop, el.offsetHeight];
        })""")


def check(page):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.add_init_script("""
      localStorage.setItem('picker_students', JSON.stringify(
        Array.from({length: 8}, (_, i) => ({name: '体验生' + (i+1)}))));
    """)
    page.goto((Path(__file__).resolve().parents[1] / "src/index.html").as_uri())
    find = page.locator
    key = page.keyboard.press
    evaluate = page.evaluate
    expect(find("#total")).to_have_text("0 / 8")
    classic = controls_layout(page)
    find("#customCount").click()
    for value in ["", "-1", "0", "1.5", "9"]:
        find("#countInput").fill(value)
        expect(find("#applyCount")).to_be_disabled()
    find("#countInput").fill("5")
    key("Enter")
    expect(find("#customCount")).to_have_attribute("aria-pressed", "true")
    assert controls_layout(page) == classic
    key("Space")
    expect(find("#performance .person")).to_have_count(5)
    key("Space")
    expect(find("#outcome .person")).to_have_count(5)
    expect(find("#total")).to_have_text("5 / 8")
    assert evaluate("room.history.length === 1 && new Set(visible.ids).size === 5")

    # 揭晓后有 350 毫秒的防连点保护。
    page.wait_for_timeout(400)
    key("Space")
    expect(find("#performance .person")).to_have_count(3)
    key("Space")
    expect(find("#total")).to_have_text("8 / 8")
    find("#undo").click()
    expect(find("#total")).to_have_text("5 / 8")
    find("#undo").click()
    expect(find("#total")).to_have_text("0 / 8")

    find('[data-mode="cards"]').click()
    expect(find("#customCount")).to_be_hidden()
    # 右侧的撤销和重置按钮较宽时，人数选择框两端也应等宽。
    bar = find("#mode").bounding_box()
    single = find('[data-count="1"]').bounding_box()
    double = find('[data-count="2"]').bounding_box()
    left = single["x"] - bar["x"]
    right = bar["x"] + bar["width"] - double["x"] - double["width"]
    assert abs(left - right) < 1, (left, right)
    find('[data-count="2"]').click()
    interactive = controls_layout(page)
    find("#autoFlip").click()
    assert controls_layout(page) == interactive
    locked = evaluate("pending.autoIds")
    assert len(set(locked)) == 2
    expect(find("#autoFlip")).to_be_disabled()
    expect(find("#performance .chosen")).to_have_count(1)
    expect(find("#performance .chosen small")).to_have_text("A")
    expect(find("#performance .chosen")).to_have_count(2)
    expect(find("#outcome .card")).to_have_count(3)
    assert controls_layout(page) == interactive
    assert evaluate("room.history[0].ids") == locked
    expect(find("#total")).to_have_text("2 / 8")

    find("#undo").click()
    find('[data-mode="cards"]').click()
    find('.card[data-slot="1"]').click()
    first = evaluate("pending.cards[1]")
    expect(find("#performance .chosen small")).to_have_text("A")
    find("#autoFlip").click()
    locked = evaluate("pending.autoIds")
    assert locked[0] == first and len(set(locked)) == 2
    key("Space")
    assert evaluate("room.history.map(entry => entry.ids)") == [locked]
    find("#undo").click()
    find('[data-mode="cards"]').click()
    find("#autoFlip").click()
    key("Escape")
    expect(find("#customCount")).to_contain_text("5 人")
    expect(find("#total")).to_have_text("0 / 8")
    assert evaluate("!pending && !room.history.length")
    # 礼包开启后，右侧一键变两键，整排控件仍应留在原位。
    find('[data-mode="gift"]').click()
    expect(find("#openNow")).to_be_visible()
    expect(find("#undo")).to_be_hidden()
    expect(find("#reset")).to_be_hidden()
    assert controls_layout(page) == interactive
    find("#openNow").click()
    expect(find("#openNow")).to_be_hidden()
    expect(find("#undo")).to_be_visible()
    expect(find("#reset")).to_be_visible()
    assert controls_layout(page) == interactive
    find("#undo").click()
    expect(find("#total")).to_have_text("0 / 8")
    check_wheel_start(page)
    find('[data-mode="classic"]').click()
    check_count_hold(page)
    assert not errors, errors


def check_wheel_start(page):
    find = page.locator
    key = page.keyboard.press

    def expect_ready():
        expect(find("#stage.ready .wheel-cover")).to_be_visible()
        expect(find("#draw")).to_have_text("开始点名")
        expect(find("#manage")).to_be_enabled()
        expect(find(".candidates")).to_have_count(0)
        assert page.evaluate("!pending && !visible && !room.history.length")

    find('[data-mode="wheel"]').dblclick()
    expect_ready()
    find('[data-count="1"]').click()
    find('[data-count="2"]').click()
    expect_ready()
    find("#draw").click()
    expect(find(".candidates div")).to_have_count(6)
    assert page.evaluate("pending.result.ids.length === 2 && !room.history.length")
    key("Space")
    expect(find("#total")).to_have_text("2 / 8")
    find("#undo").click()
    expect_ready()

    find("#sceneMenu").click()
    find('.poster[data-scene="wheel"]').click()
    expect_ready()
    find('[data-count="1"]').click()
    key("Space")
    expect(find(".candidates")).to_be_visible()
    key("Escape")
    expect(find("#total")).to_have_text("0 / 8")

    # 首次随机到转盘时，待机不应消耗本次轮换。
    page.evaluate("rotation = ['gift', 'cards', 'wheel']")
    find("#sceneMenu").click()
    find("#random").click()
    expect_ready()
    assert page.evaluate("rotation.length === 3")
    find(".idle-prop").click()
    assert page.evaluate("pending.result.scene === 'wheel' && rotation.length === 2")
    key("Space")
    expect(find("#total")).to_have_text("1 / 8")
    find("#undo").click()


def check_count_hold(page):
    page.locator("#customCount").click()
    value = page.locator("#countInput")
    value.fill("3")
    page.locator("#countMore").click()
    expect(value).to_have_value("4")
    page.locator("#countLess").click()
    expect(value).to_have_value("3")

    # 使用虚拟时钟检查长按和松手，避免机器负载影响计时断言。
    now = datetime.now(timezone.utc)
    page.clock.install(time=now)
    page.clock.pause_at(now + timedelta(seconds=5))
    for button, start, step in [("#countMore", 3, 1), ("#countLess", 6, -1)]:
        rect = page.locator(button).bounding_box()
        page.mouse.move(rect["x"] + rect["width"]/2, rect["y"] + rect["height"]/2)
        page.mouse.down()
        page.clock.run_for(350)
        assert int(value.input_value()) == start + step
        page.clock.run_for(650)
        assert int(value.input_value()) == start + 3*step
        if step < 0:
            page.mouse.move(10, 10)
            page.clock.run_for(700)
        page.mouse.up()
        page.clock.run_for(800)
        assert int(value.input_value()) == start + 3*step
        assert page.locator("#panel").is_visible()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome", headless=True)
        try:
            check(browser.new_page(offline=True, viewport={"width": 1366, "height": 768}))
        finally:
            browser.close()
    print("离线预览检查通过")
