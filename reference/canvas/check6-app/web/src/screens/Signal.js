import { memo as _$memo } from "@solidjs/web";
import { createComponent as _$createComponent } from "@solidjs/web";
import { Errored, For, Loading, Show } from "solid-js";
import { Cover, IconButton, Notice, Screen, Skeleton, Stack, Text, TrackRow, Waveform, time } from "@ui";
import { track, tracks } from "../data";
export default function Signal(p) {
  return _$createComponent(Screen, {
    w: 1200,
    h: 800,
    get children() {
      return _$createComponent(Stack, {
        dir: "row",
        align: "stretch",
        h: 800,
        get children() {
          return [_$createComponent(Loading, {
            get fallback() {
              return _$createComponent(Skeleton, {
                w: 480,
                h: 800,
                radius: 0
              });
            },
            get children() {
              return _$createComponent(Cover, {
                get seed() {
                  return p.track.seed;
                },
                w: 480,
                h: 800,
                get label() {
                  return `${p.track.title}のカバー画像`;
                }
              });
            }
          }), _$createComponent(Stack, {
            grow: true,
            pad: 48,
            justify: "between",
            get children() {
              return [_$createComponent(Loading, {
                get fallback() {
                  return _$createComponent(NowPlayingSkeleton, {});
                },
                get children() {
                  return _$createComponent(Stack, {
                    gap: 32,
                    get children() {
                      return [
                        _$createComponent(Stack, {
                          dir: "row",
                          justify: "between",
                          align: "start",
                          gap: 24,
                          get children() {
                            return [_$createComponent(Stack, {
                              grow: true,
                              gap: 4,
                              get children() {
                                return [
                                  _$createComponent(Text, {
                                    size: "sm",
                                    weight: 600,
                                    color: "accent",
                                    children: "Signal"
                                  }),
                                  _$createComponent(Text, {
                                    size: "display",
                                    weight: 700,
                                    truncate: true,
                                    get children() {
                                      return p.track.title;
                                    }
                                  }),
                                  _$createComponent(Text, {
                                    size: "lg",
                                    color: "muted",
                                    truncate: true,
                                    get children() {
                                      return p.track.artist;
                                    }
                                  })
                                ];
                              }
                            }), _$createComponent(IconButton, {
                              icon: "heart",
                              get label() {
                                return p.liked ? "お気に入りから外す" : "お気に入りに入れる";
                              },
                              get variant() {
                                return p.liked ? "soft" : "ghost";
                              },
                              onClick: () => p.onLike?.()
                            })];
                          }
                        }),
                        _$createComponent(Stack, {
                          gap: 8,
                          get children() {
                            return [_$createComponent(Waveform, {
                              get seed() {
                                return p.track.seed;
                              },
                              get seconds() {
                                return p.track.seconds;
                              },
                              get position() {
                                return p.position;
                              },
                              h: 88,
                              onSeek: (s) => p.onSeek?.(s)
                            }), _$createComponent(Stack, {
                              dir: "row",
                              justify: "between",
                              get children() {
                                return [_$createComponent(Text, {
                                  size: "sm",
                                  weight: 600,
                                  mono: true,
                                  get children() {
                                    return time(p.position);
                                  }
                                }), _$createComponent(Text, {
                                  size: "sm",
                                  color: "muted",
                                  mono: true,
                                  get children() {
                                    return time(p.track.seconds);
                                  }
                                })];
                              }
                            })];
                          }
                        }),
                        _$createComponent(Stack, {
                          dir: "row",
                          justify: "center",
                          gap: 24,
                          get children() {
                            return [
                              _$createComponent(IconButton, {
                                icon: "previous",
                                label: "前の曲",
                                onClick: () => p.onPrevious?.()
                              }),
                              _$createComponent(IconButton, {
                                get icon() {
                                  return p.playing ? "pause" : "play";
                                },
                                get label() {
                                  return p.playing ? "一時停止" : "再生";
                                },
                                size: "lg",
                                variant: "solid",
                                onClick: () => p.onPlayPause?.()
                              }),
                              _$createComponent(IconButton, {
                                icon: "next",
                                label: "次の曲",
                                onClick: () => p.onNext?.()
                              })
                            ];
                          }
                        })
                      ];
                    }
                  });
                }
              }), _$createComponent(Stack, {
                gap: 8,
                h: 252,
                get children() {
                  return [_$createComponent(Text, {
                    size: "lg",
                    weight: 700,
                    children: "Up Next"
                  }), _$createComponent(Errored, {
                    get fallback() {
                      return _$createComponent(Notice, {
                        icon: "alert",
                        title: "次の曲を読み込めませんでした",
                        body: "再生中の曲はそのまま聴けます",
                        action: "もう一度",
                        onAction: () => p.onRetryQueue?.()
                      });
                    },
                    get children() {
                      return _$createComponent(Loading, {
                        get fallback() {
                          return _$createComponent(QueueSkeleton, {});
                        },
                        get children() {
                          return _$memo(() => {
                            return _$memo(() => {
                              return p.queue.length > 0;
                            })() ? _$createComponent(Stack, { get children() {
                              return _$createComponent(For, {
                                get each() {
                                  return p.queue.slice(0, 3);
                                },
                                children: (track) => _$createComponent(TrackRow, {
                                  track,
                                  onClick: () => p.onSelect?.(track.id)
                                })
                              });
                            } }) : _$createComponent(Notice, {
                              icon: "music",
                              title: "次の曲はありません",
                              body: "この曲が終わると再生が止まります"
                            });
                          });
                        }
                      });
                    }
                  })];
                }
              })];
            }
          })];
        }
      });
    }
  });
}
function NowPlayingSkeleton() {
  return _$createComponent(Stack, {
    gap: 32,
    get children() {
      return [
        _$createComponent(Stack, {
          gap: 12,
          get children() {
            return [
              _$createComponent(Skeleton, {
                w: 80,
                h: 16
              }),
              _$createComponent(Skeleton, {
                w: 420,
                h: 60
              }),
              _$createComponent(Skeleton, {
                w: 180,
                h: 24
              })
            ];
          }
        }),
        _$createComponent(Skeleton, { h: 88 }),
        _$createComponent(Stack, {
          dir: "row",
          justify: "center",
          get children() {
            return _$createComponent(Skeleton, {
              w: 240,
              h: 72,
              radius: 40
            });
          }
        })
      ];
    }
  });
}
function QueueSkeleton() {
  return _$createComponent(Stack, {
    gap: 12,
    pad: 12,
    get children() {
      return [
        _$createComponent(Skeleton, { h: 48 }),
        _$createComponent(Skeleton, { h: 48 }),
        _$createComponent(Skeleton, { h: 48 })
      ];
    }
  });
}
const base = (s) => ({
  track: track(s),
  position: 40 + s * 23,
  playing: s % 2 === 0,
  liked: s % 3 === 0,
  queue: tracks(3, s + 1)
});
export const cases = [
  (s) => ({ args: base(s) }),
  (s) => ({ args: {
    ...base(s),
    playing: false,
    liked: false,
    position: 0
  } }),
  (s) => ({ args: {
    ...base(s),
    queue: []
  } }),
  (s) => ({
    args: base(s),
    wait: { queue: "loading" }
  }),
  (s) => ({
    args: base(s),
    wait: { queue: "failed" }
  })
];
