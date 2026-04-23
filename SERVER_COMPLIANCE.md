# Arena X CS2 Server Compliance

Arena X-ის CS2 სერვერებზე არ უნდა ჩაირთოს plugin, რომელიც მოთამაშეს აძლევს ან უსიმულირებს Steam inventory items-ს, თუ ის item მის Steam inventory-ში არ არის.

Valve-ის Game Server Operation Guidelines-ში აკრძალულია:

- მოთამაშისთვის დროებითი ownership-ის მიცემა ისეთი items-ზე, რომელიც inventory-ში არ აქვს.
- weapon skins, knives, gloves ან სხვა inventory/profile status-ის გაყალბება.
- plugin, რომელიც ხელს უშლის მოთამაშის რეალური CS inventory/profile-ის სწორად მუშაობას.

ამიტომ Arena X-ის guideline-safe setup-ში:

- `WeaponPaints`/`!ws`/`!knife`/`!gloves` ტიპის plugin-ები გამორთულია.
- სერვერზე დაშვებულია stock weapons, maps, lobby/server creation, admin tools, practice configs, retake/5v5 settings.
- საიტზე შეიძლება დარჩეს skin preview/loadout UI როგორც ვიზუალური preview, მაგრამ ის არ უნდა იძლეოდეს in-game official skin spoofing-ს.

თუ მომავალში custom cosmetics გვინდა, უსაფრთხო გზა არის მხოლოდ ისეთი სისტემა, რომელიც არ ასახავს official CS2 inventory ownership-ს და არ იყენებს official market skins/knives/gloves-ს როგორც მოთამაშის საკუთრებას.
