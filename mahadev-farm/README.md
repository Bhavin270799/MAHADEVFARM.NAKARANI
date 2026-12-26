# Mahadev Farm

An anime-style ride through the farm. Scrolling moves the horse cart from morning to night, through each fruit field, past the animals, and home to the farmhouse with the phone numbers.
The **ગુજરાતી / English** button at the top switches the language.
It is plain HTML, CSS and JavaScript, so there is nothing to install or build. All the art is drawn by the code.

## Change the text or add a fruit

1. Open `edit.html` in Chrome or Edge (double-click it).
2. Pick a section on the left, for example **Fruits**, then **Add fruit**.
3. Fill in the form. The preview on the right updates as you type.
4. Press **Save**. The first time, pick this `mahadev-farm` folder and allow changes.

Save updates `content.js` and puts new pictures in `images/`. Large pictures are made smaller automatically.
In Firefox or Safari, Save downloads the files instead, and you move them into this folder yourself.

## Put the site online with GitHub Pages

1. On github.com, create a new **public** repository named `mahadev-farm`.
2. On its page, choose **uploading an existing file**.
3. Open this folder, select everything inside it (including the `assets` folder) and drag it all onto the page.
4. Check that the list shows names starting with `assets/`, then press **Commit changes**.
5. Open **Settings > Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.
6. After a minute or two the site is at `https://<your-username>.github.io/mahadev-farm/`.

## Update the live site later

1. Save your changes in `edit.html`. It lists the files that changed.
2. In the repository, choose **Add file > Upload files**.
3. Drag in `content.js`, plus the `images` folder if you added pictures.
4. Press **Commit changes**.

## Good to know

- To send someone straight to the Gujarati page, add `?lang=gu` to the end of the address.
- If a device has animations turned off, the site shows still pictures and a **Play with motion** button.
- Everything in the repository is public, including hidden fruits and the phone numbers.
- `edit.html` is safe to upload. It can only change files on the computer of the person using it, not the live site.
- The title and description that Google and link previews show are near the top of `index.html`. Change them there if the fruits or the contact person change.

## Files

| File | What it is |
| --- | --- |
| `content.js` | All the text, phone numbers and picture names |
| `edit.html` | The editor |
| `index.html` | The site |
| `assets/` | Design (`style.css`), page text (`main.js`), the ride (`farm.js`), the drawings (`art.js`) and editor code |
