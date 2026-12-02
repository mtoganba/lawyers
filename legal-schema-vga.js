// Forms copied from VGA documentForms.json and normalized using reference_forms.py. Only stages 2 and 3.
export const QUALITY_FORMS = {
  "2": {
    "sources": [
      "stage2-052"
    ],
    "group": true,
    "groupPanel": false,
    "sections": [
      {
        "key": "quality",
        "title": "Сведения о юридической экспертизе",
        "fields": [
          {
            "key": "basis",
            "label": "2. Основание для проведения юридической экспертизы",
            "type": "select",
            "required": true,
            "options": [
              "Некачественное выполнение и нарушение сроков исполнения",
              "Наличие обращений и жалоб физических и юридических лиц",
              "Наличие возражений объекта государственного аудита",
              "Анализ результатов аудиторских мероприятий",
              "Иное"
            ],
            "choices": [
              {
                "value": "Некачественное выполнение и нарушение сроков исполнения",
                "ru": "Некачественное выполнение и нарушение сроков исполнения",
                "kz": "Орындаудың сапасыздығы және орындау мерзімдерінің бұзылуы"
              },
              {
                "value": "Наличие обращений и жалоб физических и юридических лиц",
                "ru": "Наличие обращений и жалоб физических и юридических лиц",
                "kz": "Жеке және заңды тұлғалардың өтініштері мен шағымдарының болуы"
              },
              {
                "value": "Наличие возражений объекта государственного аудита",
                "ru": "Наличие возражений объекта государственного аудита",
                "kz": "Мемлекеттік аудит объектісінің қарсылықтарының болуы"
              },
              {
                "value": "Анализ результатов аудиторских мероприятий",
                "ru": "Анализ результатов аудиторских мероприятий",
                "kz": "Аудиторлық іс-шаралар нәтижелерін талдау"
              },
              {
                "value": "Иное",
                "ru": "Иное",
                "kz": "Өзге"
              }
            ],
            "kzKey": "basisKz",
            "placeholder": "Выберите основание для проведения юридической экспертизы"
          },
          {
            "key": "date",
            "label": "Дата начала экспертизы",
            "type": "date",
            "required": true,
            "half": true
          },
          {
            "key": "level",
            "label": "Уровень экспертизы",
            "type": "select",
            "required": true,
            "options": [
              "2",
              "3"
            ],
            "choices": [
              {
                "value": "2",
                "ru": "Юридическая экспертиза 2",
                "kz": "Заң сараптамасы 2"
              },
              {
                "value": "3",
                "ru": "Юридическая экспертиза 3",
                "kz": "Заң сараптамасы 3"
              }
            ],
            "placeholder": "Выберите уровень кк",
            "half": true,
            "readOnly": true
          },
          {
            "key": "receivedAt",
            "label": "Дата поступления полного комплекта материалов",
            "type": "date",
            "required": false,
            "hidden": true
          },
          {
            "key": "departmentReview",
            "label": "Требуется согласование ведомством",
            "type": "boolean",
            "required": false,
            "hidden": true
          },
          {
            "key": "approverPosition",
            "label": "Должность утверждающего заключение",
            "type": "text",
            "required": false,
            "hidden": true
          }
        ],
        "heading": "Общая информация"
      },
      {
        "key": "experts",
        "title": "Лица, осуществляющие проверки",
        "fields": [],
        "view": "qualityExpert"
      },
      {
        "key": "context",
        "title": "Сведения об аудиторском мероприятии · пункты 1, 3–8",
        "fields": [
          {
            "key": "object",
            "label": "1. Наименование объекта государственного аудита",
            "type": "long",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "legalBasis",
            "label": "Правовые основания для проведения аудиторского мероприятия",
            "type": "long",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "purpose",
            "label": "3. Цель (предмет) аудиторского мероприятия (проверки)",
            "type": "long",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "type",
            "label": "4. Тип государственного аудита",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "period",
            "label": "5. Период, охватываемый аудиторским мероприятием",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "duration",
            "label": "6. Сроки проведения аудиторского мероприятия",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "group",
            "label": "7. Состав группы государственного аудита (государственный аудитор)",
            "type": "long",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "responsible",
            "label": "Лицо, ответственное за аудиторское мероприятие",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "objects",
            "label": "8. Перечень объектов, охваченных аудитом (проверкой)",
            "type": "long",
            "required": false,
            "kzOptional": true
          }
        ]
      },
      {
        "key": "requirements",
        "title": "Оценка соблюдения требований · пункты 9, 11–15",
        "fields": [
          {
            "key": "compliance",
            "label": "9. Соблюдение требований к подготовительному этапу организации аудиторского мероприятия",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "formCompliance",
            "label": "11. Соответствие проекта документов/документов аудиторского мероприятия установленным типовым требованиям к их форме и структуре",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "counter",
            "label": "12. Соблюдение оснований проведения встречной проверки (при наличии)",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "timeliness",
            "label": "13. Своевременность направления руководству объекта государственного аудита проектов документов о результатах аудита для ознакомления",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "measures",
            "label": "14. Обоснованность и своевременность принятых мер реагирования финансового контроля",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "recognition",
            "label": "15. Признание документов, подтверждающих принятые объектом государственного аудита меры по восстановлению и возмещению в бюджет сумм финансовых нарушений, в том числе в ходе проведения внутреннего государственного аудита (заполняется при юридической экспертизе третьего этапа)",
            "type": "bilingual",
            "required": false,
            "kzOptional": true,
            "readOnly": true
          },
          {
            "key": "document1",
            "label": "Соответствие формы и структуры документа",
            "type": "bilingual",
            "hidden": true,
            "required": false
          },
          {
            "key": "document2",
            "label": "Соответствие формы и структуры документа",
            "type": "bilingual",
            "hidden": true,
            "required": false
          },
          {
            "key": "document3",
            "label": "Соответствие формы и структуры документа",
            "type": "bilingual",
            "hidden": true,
            "required": false
          }
        ]
      },
      {
        "key": "coverage",
        "title": "10. Полнота охвата и раскрытия вопросов программы аудита, оценка достижения цели аудиторского мероприятия",
        "fields": [
          {
            "key": "indicator",
            "label": "Показатель государственного аудита",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "question",
            "label": "№ и наименование вопроса программы аудита",
            "type": "long",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "reimbursement",
            "label": "Подлежит возмещению, тыс. тенге",
            "type": "number",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "restoration",
            "label": "Подлежит восстановлению, тыс. тенге",
            "type": "number",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "procedural",
            "label": "Процедурные нарушения, тыс. тенге",
            "type": "number",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "paragraph",
            "label": "Номер пункта нарушения согласно аудиторскому отчёту",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "assessment",
            "label": "Оценка обоснованности выводов государственного аудитора",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "violationId",
            "label": "Нарушение из реестра",
            "type": "text",
            "required": false
          },
          {
            "key": "npa",
            "label": "Статья, пункт и подпункт нормативного правового акта",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          }
        ],
        "collection": true,
        "min": 0
      },
      {
        "key": "coverageSummary",
        "title": "Выводы по полноте охвата вопросов программы",
        "fields": [
          {
            "key": "text",
            "label": "Выводы по пункту 10",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          }
        ]
      },
      {
        "key": "conclusion",
        "title": "Выводы",
        "fields": [
          {
            "key": "decision",
            "label": "Решение по выводам",
            "type": "select",
            "required": true,
            "options": [
              "Без замечаний",
              "С замечаниями",
              "Не соответствуют"
            ],
            "choices": [
              {
                "value": "Без замечаний",
                "ru": "Соответствуют",
                "kz": "Сәйкес келеді"
              },
              {
                "value": "С замечаниями",
                "ru": "Соответствуют с замечаниями",
                "kz": "Ескертпелермен сәйкес келеді"
              },
              {
                "value": "Не соответствуют",
                "ru": "Не соответствуют",
                "kz": "Сәйкес келмейді"
              }
            ],
            "placeholder": "Выберите решение по выводам"
          },
          {
            "key": "text",
            "label": "16. Выводы и рекомендации",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          }
        ]
      },
      {
        "key": "requirementRemarks",
        "title": "Замечания к соблюдению требований",
        "fields": [
          {
            "key": "present",
            "label": "Замечания к соблюдению требований",
            "type": "boolean",
            "required": false,
            "bare": true
          }
        ],
        "heading": "Замечания к документам"
      },
      {
        "key": "remarks",
        "title": "Замечания к документам (при наличии)",
        "fields": [
          {
            "key": "document",
            "label": "Документ",
            "type": "text",
            "required": true
          },
          {
            "key": "version",
            "label": "Версия документа",
            "type": "text",
            "required": true
          },
          {
            "key": "remark",
            "label": "Замечание",
            "type": "bilingual",
            "required": true,
            "kzOptional": true
          },
          {
            "key": "recommendation",
            "label": "Рекомендация",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          }
        ],
        "collection": true,
        "min": 0,
        "embedded": true,
        "shownBy": "present"
      },
      {
        "key": "corrections",
        "title": "Корректировки реестра нарушений (при необходимости)",
        "fields": [
          {
            "key": "violationId",
            "label": "Нарушение",
            "type": "text",
            "required": false,
            "hidden": true
          },
          {
            "key": "field",
            "label": "Изменяемое поле",
            "type": "text",
            "required": false,
            "hidden": true
          },
          {
            "key": "current",
            "label": "Текущее значение",
            "type": "text",
            "required": false,
            "hidden": true
          },
          {
            "key": "next",
            "label": "Новое значение",
            "type": "text",
            "required": false,
            "hidden": true
          },
          {
            "key": "assessment",
            "label": "Оценка обоснованности выводов государственного аудитора",
            "type": "bilingual",
            "required": false,
            "hidden": true,
            "kzOptional": true
          }
        ],
        "collection": true,
        "min": 0
      },
      {
        "key": "violationsView",
        "title": "Нарушения",
        "fields": [],
        "view": "violations"
      }
    ],
    "attachmentsPanel": {
      "title": "Вложения"
    }
  },
  "3": {
    "sources": [
      "stage3-017"
    ],
    "group": true,
    "groupPanel": false,
    "sections": [
      {
        "key": "quality",
        "title": "Сведения о юридической экспертизе",
        "fields": [
          {
            "key": "basis",
            "label": "2. Основание для проведения юридической экспертизы",
            "type": "select",
            "required": true,
            "options": [
              "Некачественное выполнение и нарушение сроков исполнения",
              "Наличие обращений и жалоб физических и юридических лиц",
              "Наличие возражений объекта государственного аудита",
              "Анализ результатов аудиторских мероприятий",
              "Иное"
            ],
            "choices": [
              {
                "value": "Некачественное выполнение и нарушение сроков исполнения",
                "ru": "Некачественное выполнение и нарушение сроков исполнения",
                "kz": "Орындаудың сапасыздығы және орындау мерзімдерінің бұзылуы"
              },
              {
                "value": "Наличие обращений и жалоб физических и юридических лиц",
                "ru": "Наличие обращений и жалоб физических и юридических лиц",
                "kz": "Жеке және заңды тұлғалардың өтініштері мен шағымдарының болуы"
              },
              {
                "value": "Наличие возражений объекта государственного аудита",
                "ru": "Наличие возражений объекта государственного аудита",
                "kz": "Мемлекеттік аудит объектісінің қарсылықтарының болуы"
              },
              {
                "value": "Анализ результатов аудиторских мероприятий",
                "ru": "Анализ результатов аудиторских мероприятий",
                "kz": "Аудиторлық іс-шаралар нәтижелерін талдау"
              },
              {
                "value": "Иное",
                "ru": "Иное",
                "kz": "Өзге"
              }
            ],
            "kzKey": "basisKz",
            "placeholder": "Выберите основание для проведения юридической экспертизы"
          },
          {
            "key": "date",
            "label": "Дата начала экспертизы",
            "type": "date",
            "required": true,
            "half": true
          },
          {
            "key": "level",
            "label": "Уровень экспертизы",
            "type": "select",
            "required": true,
            "options": [
              "2",
              "3"
            ],
            "choices": [
              {
                "value": "2",
                "ru": "Юридическая экспертиза 2",
                "kz": "Заң сараптамасы 2"
              },
              {
                "value": "3",
                "ru": "Юридическая экспертиза 3",
                "kz": "Заң сараптамасы 3"
              }
            ],
            "placeholder": "Выберите уровень кк",
            "half": true,
            "readOnly": true
          },
          {
            "key": "receivedAt",
            "label": "Дата поступления полного комплекта материалов",
            "type": "date",
            "required": false,
            "hidden": true
          },
          {
            "key": "departmentReview",
            "label": "Требуется согласование ведомством",
            "type": "boolean",
            "required": false,
            "hidden": true
          },
          {
            "key": "approverPosition",
            "label": "Должность утверждающего заключение",
            "type": "text",
            "required": false,
            "hidden": true
          }
        ],
        "heading": "Общая информация"
      },
      {
        "key": "experts",
        "title": "Лица, осуществляющие проверки",
        "fields": [],
        "view": "qualityExpert"
      },
      {
        "key": "context",
        "title": "Сведения об аудиторском мероприятии · пункты 1, 3–8",
        "fields": [
          {
            "key": "object",
            "label": "1. Наименование объекта государственного аудита",
            "type": "long",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "legalBasis",
            "label": "Правовые основания для проведения аудиторского мероприятия",
            "type": "long",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "purpose",
            "label": "3. Цель (предмет) аудиторского мероприятия (проверки)",
            "type": "long",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "type",
            "label": "4. Тип государственного аудита",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "period",
            "label": "5. Период, охватываемый аудиторским мероприятием",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "duration",
            "label": "6. Сроки проведения аудиторского мероприятия",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "group",
            "label": "7. Состав группы государственного аудита (государственный аудитор)",
            "type": "long",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "responsible",
            "label": "Лицо, ответственное за аудиторское мероприятие",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "objects",
            "label": "8. Перечень объектов, охваченных аудитом (проверкой)",
            "type": "long",
            "required": false,
            "kzOptional": true
          }
        ]
      },
      {
        "key": "requirements",
        "title": "Оценка соблюдения требований · пункты 9, 11–15",
        "fields": [
          {
            "key": "compliance",
            "label": "9. Соблюдение требований к подготовительному этапу организации аудиторского мероприятия",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "formCompliance",
            "label": "11. Соответствие проекта документов/документов аудиторского мероприятия установленным типовым требованиям к их форме и структуре",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "counter",
            "label": "12. Соблюдение оснований проведения встречной проверки (при наличии)",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "timeliness",
            "label": "13. Своевременность направления руководству объекта государственного аудита проектов документов о результатах аудита для ознакомления",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "measures",
            "label": "14. Обоснованность и своевременность принятых мер реагирования финансового контроля",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "recognition",
            "label": "15. Признание документов, подтверждающих принятые объектом государственного аудита меры по восстановлению и возмещению в бюджет сумм финансовых нарушений, в том числе в ходе проведения внутреннего государственного аудита",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "document1",
            "label": "Соответствие формы и структуры документа",
            "type": "bilingual",
            "hidden": true,
            "required": false
          }
        ]
      },
      {
        "key": "coverage",
        "title": "10. Полнота охвата и раскрытия вопросов программы аудита, оценка достижения цели аудиторского мероприятия",
        "fields": [
          {
            "key": "indicator",
            "label": "Показатель государственного аудита",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "question",
            "label": "№ и наименование вопроса программы аудита",
            "type": "long",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "reimbursement",
            "label": "Подлежит возмещению, тыс. тенге",
            "type": "number",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "restoration",
            "label": "Подлежит восстановлению, тыс. тенге",
            "type": "number",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "procedural",
            "label": "Процедурные нарушения, тыс. тенге",
            "type": "number",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "paragraph",
            "label": "Номер пункта нарушения согласно аудиторскому отчёту",
            "type": "text",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "assessment",
            "label": "Оценка обоснованности выводов государственного аудитора",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          },
          {
            "key": "violationId",
            "label": "Нарушение из реестра",
            "type": "text",
            "required": false
          },
          {
            "key": "npa",
            "label": "Статья, пункт и подпункт нормативного правового акта",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          }
        ],
        "collection": true,
        "min": 0
      },
      {
        "key": "coverageSummary",
        "title": "Выводы по полноте охвата вопросов программы",
        "fields": [
          {
            "key": "text",
            "label": "Выводы по пункту 10",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          }
        ]
      },
      {
        "key": "conclusion",
        "title": "Выводы",
        "fields": [
          {
            "key": "decision",
            "label": "Решение по выводам",
            "type": "select",
            "required": true,
            "options": [
              "Без замечаний",
              "С замечаниями",
              "Не соответствуют"
            ],
            "choices": [
              {
                "value": "Без замечаний",
                "ru": "Соответствуют",
                "kz": "Сәйкес келеді"
              },
              {
                "value": "С замечаниями",
                "ru": "Соответствуют с замечаниями",
                "kz": "Ескертпелермен сәйкес келеді"
              },
              {
                "value": "Не соответствуют",
                "ru": "Не соответствуют",
                "kz": "Сәйкес келмейді"
              }
            ],
            "placeholder": "Выберите решение по выводам"
          },
          {
            "key": "text",
            "label": "16. Выводы и рекомендации",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          }
        ]
      },
      {
        "key": "requirementRemarks",
        "title": "Замечания к соблюдению требований",
        "fields": [
          {
            "key": "present",
            "label": "Замечания к соблюдению требований",
            "type": "boolean",
            "required": false,
            "bare": true
          }
        ],
        "heading": "Замечания к документам"
      },
      {
        "key": "remarks",
        "title": "Замечания к документам (при наличии)",
        "fields": [
          {
            "key": "document",
            "label": "Документ",
            "type": "text",
            "required": true
          },
          {
            "key": "version",
            "label": "Версия документа",
            "type": "text",
            "required": true
          },
          {
            "key": "remark",
            "label": "Замечание",
            "type": "bilingual",
            "required": true,
            "kzOptional": true
          },
          {
            "key": "recommendation",
            "label": "Рекомендация",
            "type": "bilingual",
            "required": false,
            "kzOptional": true
          }
        ],
        "collection": true,
        "min": 0,
        "embedded": true,
        "shownBy": "present"
      },
      {
        "key": "corrections",
        "title": "Корректировки реестра нарушений (при необходимости)",
        "fields": [
          {
            "key": "violationId",
            "label": "Нарушение",
            "type": "text",
            "required": false,
            "hidden": true
          },
          {
            "key": "field",
            "label": "Изменяемое поле",
            "type": "text",
            "required": false,
            "hidden": true
          },
          {
            "key": "current",
            "label": "Текущее значение",
            "type": "text",
            "required": false,
            "hidden": true
          },
          {
            "key": "next",
            "label": "Новое значение",
            "type": "text",
            "required": false,
            "hidden": true
          },
          {
            "key": "assessment",
            "label": "Оценка обоснованности выводов государственного аудитора",
            "type": "bilingual",
            "required": false,
            "hidden": true,
            "kzOptional": true
          }
        ],
        "collection": true,
        "min": 0
      },
      {
        "key": "violationsView",
        "title": "Нарушения",
        "fields": [],
        "view": "violations"
      }
    ],
    "attachmentsPanel": {
      "title": "Вложения"
    }
  }
};
