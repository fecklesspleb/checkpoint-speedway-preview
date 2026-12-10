# Checkpoint Speedway: recovered baseline from live builds (Dec 10, 2026)

**This is built code, not the original source.** It is the set of files each host serves to players, downloaded with read-only HTTP GETs after the box was restored from a snapshot from about Dec 3, 2026. The original source for this live version is lost (see docs/RECOVERY_2026-12-10.md).

Nothing on any host (Pages, itch, Playgama) was changed.

Host-injected loader scripts are referenced by the served `index.html` but are not part of the game build, so they are not stored here: itch `https://static.itch.io/htmlgame.js`, Playgama `https://games.playgama.net/assets/bootstrap.js`.

## Sources

- **GitHub Pages**: `https://fecklesspleb.github.io/checkpoint-speedway-preview/<file>`. GitHub Pages, fetched with ?cb= cache-buster. Files saved: 55. Fetched 2026-12-10 11:27:23 AM ET to 2026-12-10 11:27:26 AM ET.
- **itch.io HTML5 embed**: `https://html-classic.itch.zone/html/21261060/<file>`. itch upload id: html/21261060 (page https://fecklesspleb.itch.io/checkpoint-speedway). Files saved: 54. Fetched 2026-12-10 11:27:23 AM ET to 2026-12-10 11:27:26 AM ET.
- **Playgama**: `https://games.playgama.com/cmxgrrs9g0dimo30ht0rj6xim/<file>`. Playgama archive id: cmxgrrs9g0dimo30ht0rj6xim ("checkpoint-speedway-playgama-v0.4.3", published Dec 9, 2026 6:41 PM ET). Files saved: 56. Fetched 2026-12-10 11:27:23 AM ET to 2026-12-10 11:27:26 AM ET.
- GitHub fecklesspleb/checkpoint-speedway-preview main = 9f03a4c (built Pages site, v0.4.3).

## File list with sha256

| File | pages sha256 | itch sha256 | playgama sha256 | Match across hosts |
|---|---|---|---|---|
| `GPL-3.0.txt` | not served (404) | not served (404) | `3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986` | missing on: pages, itch |
| `LGPL-3.0.txt` | not served (404) | not served (404) | `e3a994d82e644b03a792a930f574002658412f62407f5fee083f2555c5f23118` | missing on: pages, itch |
| `LICENSES.txt` | `c6a66fa14a43faf16600179de346169d793ad2992fd9e201c958a873fc8240d3` | `c6a66fa14a43faf16600179de346169d793ad2992fd9e201c958a873fc8240d3` | `c6a66fa14a43faf16600179de346169d793ad2992fd9e201c958a873fc8240d3` | identical |
| `NOTICE.txt` | not served (404) | not served (404) | `a069d33c728cb9a9151b7a6fda9e62ec90d8a8bc21275b4634b868ff458c773d` | missing on: pages, itch |
| `README.md` | `b222bee11a5138bfcd48049e9e104d6dfef01d542ed4dd4f57b1ee2e80e7ae90` | not served (404) | not served (404) | missing on: itch, playgama |
| `art/manifest.json` | `afcc7ff14e1173abe0f5d48c3b8594375bd31199c3d2dfb2abc9be98f659e3ee` | `afcc7ff14e1173abe0f5d48c3b8594375bd31199c3d2dfb2abc9be98f659e3ee` | `afcc7ff14e1173abe0f5d48c3b8594375bd31199c3d2dfb2abc9be98f659e3ee` | identical |
| `art/sky_1.jpg` | `af8692f61cca85dd60116ced336b8eda7b08956574eafd2e41255270de4119a5` | `af8692f61cca85dd60116ced336b8eda7b08956574eafd2e41255270de4119a5` | `af8692f61cca85dd60116ced336b8eda7b08956574eafd2e41255270de4119a5` | identical |
| `art/sky_2.jpg` | `79393797fb287710fc627f22b2006bb39886d8f4d305afdbb808693b571d74de` | `79393797fb287710fc627f22b2006bb39886d8f4d305afdbb808693b571d74de` | `79393797fb287710fc627f22b2006bb39886d8f4d305afdbb808693b571d74de` | identical |
| `art/sky_3.jpg` | `bf62b9b1abfca9a0b38da405ceb84a2a1fb2a234a6e6b18f07e0954aff960be1` | `bf62b9b1abfca9a0b38da405ceb84a2a1fb2a234a6e6b18f07e0954aff960be1` | `bf62b9b1abfca9a0b38da405ceb84a2a1fb2a234a6e6b18f07e0954aff960be1` | identical |
| `art/sky_4.jpg` | `2220bace9a0cabf3af00790aa012b4486e017748731da3aadcfc51c3e4840a85` | `2220bace9a0cabf3af00790aa012b4486e017748731da3aadcfc51c3e4840a85` | `2220bace9a0cabf3af00790aa012b4486e017748731da3aadcfc51c3e4840a85` | identical |
| `art/sky_5.jpg` | `ffa08bca4dc8dca97b8adf3426abdf8c397fc8ae7af2b15759166d7ff9723508` | `ffa08bca4dc8dca97b8adf3426abdf8c397fc8ae7af2b15759166d7ff9723508` | `ffa08bca4dc8dca97b8adf3426abdf8c397fc8ae7af2b15759166d7ff9723508` | identical |
| `art/sky_6.jpg` | `340e16b584085a86997063459e47ba0c976237ba5598bbbfc28f31dbaf9290fc` | `340e16b584085a86997063459e47ba0c976237ba5598bbbfc28f31dbaf9290fc` | `340e16b584085a86997063459e47ba0c976237ba5598bbbfc28f31dbaf9290fc` | identical |
| `art/spr_bush_a.png` | `15c33ede3f15330cdb51fedb001227396dfca6946b32ed2eac41644676794898` | `15c33ede3f15330cdb51fedb001227396dfca6946b32ed2eac41644676794898` | `15c33ede3f15330cdb51fedb001227396dfca6946b32ed2eac41644676794898` | identical |
| `art/spr_bush_b.png` | `d327936f1acb45690df25d278cfa89857088284ce4c46ee0ce702b6b45f049cd` | `d327936f1acb45690df25d278cfa89857088284ce4c46ee0ce702b6b45f049cd` | `d327936f1acb45690df25d278cfa89857088284ce4c46ee0ce702b6b45f049cd` | identical |
| `art/spr_bush_c.png` | `678da223d5e22df42a6aa833f5fee2e7e5258fe7ede6aa834f948b5c198acd3c` | `678da223d5e22df42a6aa833f5fee2e7e5258fe7ede6aa834f948b5c198acd3c` | `678da223d5e22df42a6aa833f5fee2e7e5258fe7ede6aa834f948b5c198acd3c` | identical |
| `art/spr_dead.png` | `cbfab38ddb7441fddbbe088938f49487ecf84f8c092b412d626fb14b6070cb02` | `cbfab38ddb7441fddbbe088938f49487ecf84f8c092b412d626fb14b6070cb02` | `cbfab38ddb7441fddbbe088938f49487ecf84f8c092b412d626fb14b6070cb02` | identical |
| `art/spr_tree_a.png` | `5eacb83e2d1b1b65c13387894e458118de90db2370e9e82dae03f8400d2a66b1` | `5eacb83e2d1b1b65c13387894e458118de90db2370e9e82dae03f8400d2a66b1` | `5eacb83e2d1b1b65c13387894e458118de90db2370e9e82dae03f8400d2a66b1` | identical |
| `art/spr_tree_b.png` | `e1ce5ec91fa8b176f441450bda24acd5c5223d7bf29ea0bbaea53d352eaa19fe` | `e1ce5ec91fa8b176f441450bda24acd5c5223d7bf29ea0bbaea53d352eaa19fe` | `e1ce5ec91fa8b176f441450bda24acd5c5223d7bf29ea0bbaea53d352eaa19fe` | identical |
| `art/spr_tree_c.png` | `40b991826959ce7a8eb3fe8412942f208d8e052e7b90994c218be22128e37839` | `40b991826959ce7a8eb3fe8412942f208d8e052e7b90994c218be22128e37839` | `40b991826959ce7a8eb3fe8412942f208d8e052e7b90994c218be22128e37839` | identical |
| `art/spr_tree_d.png` | `ad96712d0b2ba0cfc70918be388ac1ade412aea8af0ec1f32558892f2d6d84fe` | `ad96712d0b2ba0cfc70918be388ac1ade412aea8af0ec1f32558892f2d6d84fe` | `ad96712d0b2ba0cfc70918be388ac1ade412aea8af0ec1f32558892f2d6d84fe` | identical |
| `art/tex_asphalt.jpg` | `5c8ce64c7927f033658d0c5bb42d2e31744b4ac99e135f60305a084ae3c1e8bf` | `5c8ce64c7927f033658d0c5bb42d2e31744b4ac99e135f60305a084ae3c1e8bf` | `5c8ce64c7927f033658d0c5bb42d2e31744b4ac99e135f60305a084ae3c1e8bf` | identical |
| `art/tex_bark.jpg` | `76d8689035cd5640ea369a3c3146da38ff9fa75581f21db0e4665cc9ef72e74f` | `76d8689035cd5640ea369a3c3146da38ff9fa75581f21db0e4665cc9ef72e74f` | `76d8689035cd5640ea369a3c3146da38ff9fa75581f21db0e4665cc9ef72e74f` | identical |
| `art/tex_dirt.jpg` | `a8371338a558288bfe76c54a2d1ba5aaff7492c5fe315dd08a5a9b982a8e970f` | `a8371338a558288bfe76c54a2d1ba5aaff7492c5fe315dd08a5a9b982a8e970f` | `a8371338a558288bfe76c54a2d1ba5aaff7492c5fe315dd08a5a9b982a8e970f` | identical |
| `art/tex_grass.jpg` | `789d809173415b0fa6e6c6f8b932acae068283d72a72e90a7b8db96acb9a990a` | `789d809173415b0fa6e6c6f8b932acae068283d72a72e90a7b8db96acb9a990a` | `789d809173415b0fa6e6c6f8b932acae068283d72a72e90a7b8db96acb9a990a` | identical |
| `art/tex_rock.jpg` | `3a398ca72021f4db6a6b763b834299875279c986c5fb2f56ea7e7e77ac1e6728` | `3a398ca72021f4db6a6b763b834299875279c986c5fb2f56ea7e7e77ac1e6728` | `3a398ca72021f4db6a6b763b834299875279c986c5fb2f56ea7e7e77ac1e6728` | identical |
| `art/tex_sand.jpg` | `6542d01a3a20f83462ffba7bfb3f2211bef993a595d3b352543196a02a142fb5` | `6542d01a3a20f83462ffba7bfb3f2211bef993a595d3b352543196a02a142fb5` | `6542d01a3a20f83462ffba7bfb3f2211bef993a595d3b352543196a02a142fb5` | identical |
| `art/tex_snow.jpg` | `374e3c3b5bb4e7bd39ebf51e500ea1ac0f0bd10b3300cdfeac4201f4721de8db` | `374e3c3b5bb4e7bd39ebf51e500ea1ac0f0bd10b3300cdfeac4201f4721de8db` | `374e3c3b5bb4e7bd39ebf51e500ea1ac0f0bd10b3300cdfeac4201f4721de8db` | identical |
| `audio/beep.mp3` | `240188658129a92e1ffbed8943976427f6dee18e697b52c392dd8839d402e5fb` | `240188658129a92e1ffbed8943976427f6dee18e697b52c392dd8839d402e5fb` | `240188658129a92e1ffbed8943976427f6dee18e697b52c392dd8839d402e5fb` | identical |
| `audio/beep.ogg` | `7cc6e5b153921d8206c996d943d7be99bc552f0573f2869e5f620784a3e1f7e5` | `7cc6e5b153921d8206c996d943d7be99bc552f0573f2869e5f620784a3e1f7e5` | `7cc6e5b153921d8206c996d943d7be99bc552f0573f2869e5f620784a3e1f7e5` | identical |
| `audio/bump.mp3` | `a6af80210654851e6db38df1e731ed495707dbf9792b376dca661bccfff7bd58` | `a6af80210654851e6db38df1e731ed495707dbf9792b376dca661bccfff7bd58` | `a6af80210654851e6db38df1e731ed495707dbf9792b376dca661bccfff7bd58` | identical |
| `audio/bump.ogg` | `0b94340b4b551fc5da768031c6ac73bcf86aaf3a1cc4b789d7e286b733f9518b` | `0b94340b4b551fc5da768031c6ac73bcf86aaf3a1cc4b789d7e286b733f9518b` | `0b94340b4b551fc5da768031c6ac73bcf86aaf3a1cc4b789d7e286b733f9518b` | identical |
| `audio/checkpoint.mp3` | `c9f474341e329486f895a4578f074b4aec570ea955464d3d2dec09f040526dbc` | `c9f474341e329486f895a4578f074b4aec570ea955464d3d2dec09f040526dbc` | `c9f474341e329486f895a4578f074b4aec570ea955464d3d2dec09f040526dbc` | identical |
| `audio/checkpoint.ogg` | `cdb6ebc17df0e69cc421130575ee349500a274b4baa247bc675732664576b6fd` | `cdb6ebc17df0e69cc421130575ee349500a274b4baa247bc675732664576b6fd` | `cdb6ebc17df0e69cc421130575ee349500a274b4baa247bc675732664576b6fd` | identical |
| `audio/click.mp3` | `477fc296843bd89512c95a6cc53a6f38abbba5e919130738947a33ee42d95252` | `477fc296843bd89512c95a6cc53a6f38abbba5e919130738947a33ee42d95252` | `477fc296843bd89512c95a6cc53a6f38abbba5e919130738947a33ee42d95252` | identical |
| `audio/click.ogg` | `9548d1b328d453cbbf43158231b1d52d0300b9e06a19171e4e4d7d32220a48ef` | `9548d1b328d453cbbf43158231b1d52d0300b9e06a19171e4e4d7d32220a48ef` | `9548d1b328d453cbbf43158231b1d52d0300b9e06a19171e4e4d7d32220a48ef` | identical |
| `audio/crash.mp3` | `bad5123e75a498575984a21b72eba32a7eaa289b63155b8bacc5961fd2ba908e` | `bad5123e75a498575984a21b72eba32a7eaa289b63155b8bacc5961fd2ba908e` | `bad5123e75a498575984a21b72eba32a7eaa289b63155b8bacc5961fd2ba908e` | identical |
| `audio/crash.ogg` | `928a8e58b2b37fd62736416fae4ca5c4ca41f3e142e4d50d3fb67ae669dc05c2` | `928a8e58b2b37fd62736416fae4ca5c4ca41f3e142e4d50d3fb67ae669dc05c2` | `928a8e58b2b37fd62736416fae4ca5c4ca41f3e142e4d50d3fb67ae669dc05c2` | identical |
| `audio/engine.mp3` | `4c2a2dca35ecf4d7b3c678420d3cd043cb18b7fde124e7df969c8d2b0e00d5c8` | `4c2a2dca35ecf4d7b3c678420d3cd043cb18b7fde124e7df969c8d2b0e00d5c8` | `4c2a2dca35ecf4d7b3c678420d3cd043cb18b7fde124e7df969c8d2b0e00d5c8` | identical |
| `audio/engine.ogg` | `3bfeb94aa053d2224c4f513b78c4305235afc0ea274872fad7f73dd433ad5c65` | `3bfeb94aa053d2224c4f513b78c4305235afc0ea274872fad7f73dd433ad5c65` | `3bfeb94aa053d2224c4f513b78c4305235afc0ea274872fad7f73dd433ad5c65` | identical |
| `audio/fanfare.mp3` | `2de2883d4a3fce4381fcebb641493b73c860804529897ebd69d1ce8c78b18027` | `2de2883d4a3fce4381fcebb641493b73c860804529897ebd69d1ce8c78b18027` | `2de2883d4a3fce4381fcebb641493b73c860804529897ebd69d1ce8c78b18027` | identical |
| `audio/fanfare.ogg` | `117f2fbd5598fbd1a8455e6ec2b6b5678b2b24213594581c81b94c1eca066677` | `117f2fbd5598fbd1a8455e6ec2b6b5678b2b24213594581c81b94c1eca066677` | `117f2fbd5598fbd1a8455e6ec2b6b5678b2b24213594581c81b94c1eca066677` | identical |
| `audio/go.mp3` | `1360301e3babbadf2b4d2660c8780a47042478dd4f9bfb0aca6faa249bf13e2f` | `1360301e3babbadf2b4d2660c8780a47042478dd4f9bfb0aca6faa249bf13e2f` | `1360301e3babbadf2b4d2660c8780a47042478dd4f9bfb0aca6faa249bf13e2f` | identical |
| `audio/go.ogg` | `6bd559a7cb01c4ceaa467785fa68aaf3413ef9973ecc64b1e4ac1ff834211e07` | `6bd559a7cb01c4ceaa467785fa68aaf3413ef9973ecc64b1e4ac1ff834211e07` | `6bd559a7cb01c4ceaa467785fa68aaf3413ef9973ecc64b1e4ac1ff834211e07` | identical |
| `audio/gravel.mp3` | `82cad490fab65236b765911c70ce6b2f008611130c45d4ad5e8a25adc9a6fc26` | `82cad490fab65236b765911c70ce6b2f008611130c45d4ad5e8a25adc9a6fc26` | `82cad490fab65236b765911c70ce6b2f008611130c45d4ad5e8a25adc9a6fc26` | identical |
| `audio/gravel.ogg` | `b9fa939c62acf24f7ac145510753248aea565c7452e1679f869c3d7a4b5bd207` | `b9fa939c62acf24f7ac145510753248aea565c7452e1679f869c3d7a4b5bd207` | `b9fa939c62acf24f7ac145510753248aea565c7452e1679f869c3d7a4b5bd207` | identical |
| `audio/music_menu.mp3` | `64bf27b6cea887989f8e100b5ccd47455f08d0415685bca84f36536c353b03db` | `64bf27b6cea887989f8e100b5ccd47455f08d0415685bca84f36536c353b03db` | `64bf27b6cea887989f8e100b5ccd47455f08d0415685bca84f36536c353b03db` | identical |
| `audio/music_menu.ogg` | `64e1f9fb5803b4bfd2c4857c407078708fafdc1961f76515d4ad898619b5c358` | `64e1f9fb5803b4bfd2c4857c407078708fafdc1961f76515d4ad898619b5c358` | `64e1f9fb5803b4bfd2c4857c407078708fafdc1961f76515d4ad898619b5c358` | identical |
| `audio/music_race.mp3` | `1ab5db035dadde54d2aa52b61be3237b63a17ea2ef1427dbf44a7ae47320910f` | `1ab5db035dadde54d2aa52b61be3237b63a17ea2ef1427dbf44a7ae47320910f` | `1ab5db035dadde54d2aa52b61be3237b63a17ea2ef1427dbf44a7ae47320910f` | identical |
| `audio/music_race.ogg` | `222e508012038705e66c6a25b26eb802301be6f3cd09b654c21635e374e234a2` | `222e508012038705e66c6a25b26eb802301be6f3cd09b654c21635e374e234a2` | `222e508012038705e66c6a25b26eb802301be6f3cd09b654c21635e374e234a2` | identical |
| `audio/skid.mp3` | `bba25e12e42a1e7292d56e41ec3156b9fb1f5145bdefbc0e4c283cec3ddfc423` | `bba25e12e42a1e7292d56e41ec3156b9fb1f5145bdefbc0e4c283cec3ddfc423` | `bba25e12e42a1e7292d56e41ec3156b9fb1f5145bdefbc0e4c283cec3ddfc423` | identical |
| `audio/skid.ogg` | `d9d9d9308f3ae27659a1d06eb63b212242368a9c3d0209b212000137f27ad336` | `d9d9d9308f3ae27659a1d06eb63b212242368a9c3d0209b212000137f27ad336` | `d9d9d9308f3ae27659a1d06eb63b212242368a9c3d0209b212000137f27ad336` | identical |
| `audio/timeup.mp3` | `ad9e45001410e564b43a8c4daa9fc13883ed636428ee4f870479f5a3295a3f54` | `ad9e45001410e564b43a8c4daa9fc13883ed636428ee4f870479f5a3295a3f54` | `ad9e45001410e564b43a8c4daa9fc13883ed636428ee4f870479f5a3295a3f54` | identical |
| `audio/timeup.ogg` | `c54ced4c357dc2d1aad6497ff540846255bee73e0e63238bec4eb0e5c7062bd2` | `c54ced4c357dc2d1aad6497ff540846255bee73e0e63238bec4eb0e5c7062bd2` | `c54ced4c357dc2d1aad6497ff540846255bee73e0e63238bec4eb0e5c7062bd2` | identical |
| `game.js` | `32573dcef8c66f5aa79459c3a9ac66f284c583581b9e4c618870a920781a2d22` | `32573dcef8c66f5aa79459c3a9ac66f284c583581b9e4c618870a920781a2d22` | `fb21b32d603deb71a54ec324efa2bb28a3543cccfe84509c0526973a4094db75` | DIFFERS |
| `icon-192.png` | `4c65a7c9fab23aa7a7d563d75ab55f408941574871f6e708a3cbb2cd0a3db6aa` | `4c65a7c9fab23aa7a7d563d75ab55f408941574871f6e708a3cbb2cd0a3db6aa` | not served (404) | missing on: playgama |
| `icon-512.png` | `1f5a9c14625761af213d8c7c55f90412bab9d822df31e2a1590d6388269fa671` | `1f5a9c14625761af213d8c7c55f90412bab9d822df31e2a1590d6388269fa671` | not served (404) | missing on: playgama |
| `index.html` | `dd251b11657d51010b3d332bd3aac9f3ba8d5e83be96f5cd4d20105acf42eec3` | `d02ef03d9150bcc50b655332dd0cad9032af382ea9a17169edaa4a5c312d1b43` | `4f45ad13eabfb780f2600d9e02204dbceb2f41a3553fb77a4904418ca908fd4e` | DIFFERS |
| `manifest.webmanifest` | `cac001ab086e56be9ae319043d2c2600a5620fba0e602478f6082b5a0a182bd4` | `cac001ab086e56be9ae319043d2c2600a5620fba0e602478f6082b5a0a182bd4` | not served (404) | missing on: playgama |
| `playgama-bridge-config.json` | not served (404) | not served (404) | `8a439247b528eb8104c1c2f6493d52787dabdfd2c86d2df632f11cc0c6321dc9` | missing on: pages, itch |
| `playgama-bridge.js` | not served (404) | not served (404) | `376b57c8ea9a915e896ac55fc367225eae2901bc4d4b1fb45c9c672e202520ad` | missing on: pages, itch |

## Probed paths that returned 404 (not saved)

- pages: `GPL-3.0.txt`, `LGPL-3.0.txt`, `NOTICE.txt`, `playgama-bridge-config.json`, `playgama-bridge.js`
- itch: `GPL-3.0.txt`, `LGPL-3.0.txt`, `NOTICE.txt`, `README.md`, `playgama-bridge-config.json`, `playgama-bridge.js`
- playgama: `README.md`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest`

## Comparison with GitHub main 9f03a4c (built Pages site, v0.4.3)

- **Pages:** all 55 files served by GitHub Pages are byte-identical to `main` 9f03a4c.
- **itch (54 files):** 53 files identical to `main`. `index.html` differs (itch `d02ef03d9150bcc5...` vs `main` `dd251b11657d5101...`): the itch copy has no "(PREVIEW)" title, no preview badge and no `noindex` meta, and adds the itch `htmlgame.js` loader. `README.md` is not served on itch (404).
- **Playgama (56 files):** 49 files identical to `main`. `game.js` differs: Playgama `fb21b32d603deb71...` vs Pages/itch/GitHub `32573dcef8c66f5a...` (Playgama bridge integration, by design). `index.html` differs (Playgama `4f45ad13eabfb780...`): adds the Playgama bootstrap and `playgama-bridge.js`, drops the PWA manifest/icon links and the preview badge/noindex. Not served on Playgama (404): `README.md`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest`. Playgama only: `playgama-bridge.js`, `playgama-bridge-config.json`, `GPL-3.0.txt`, `LGPL-3.0.txt`, `NOTICE.txt`.

This branch does **not** add a `recovered/pages/` folder: the Pages build is `main` itself. Nothing was merged into `main`, because `main` is the live Pages site.

## Legacy source

- `legacy-src/` = stale local source v0.2.7 (see `legacy-src/STALE.md`). The v0.4.3 source commit 55eeb95 (named in PR #9) is not on GitHub or the box.
