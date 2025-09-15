import receitasModel from "../models/receitasModel.js";
import chefModel from "../models/chefModel.js";
import { Op } from "sequelize";

export const criarReceita = async (request, response) => {
  const {
    titulo,
    descricao,
    ingredientes,
    modoPreparo,
    tempoPreparo,
    porcoes,
    dificuldade,
    chefIds,
  } = request.body;

  if (!titulo) {
    response
      .status(400)
      .json({ mensagem: "O campo título não pode ser nulo" });
    return;
  }
  if (typeof titulo !== "string" || titulo.length < 3 || titulo.length > 100) {
    response.status(400).json({
      mensagem: "O título deve ser uma string com 3 a 100 caracteres",
    });
    return;
  }

  if (!descricao) {
    response
      .status(400)
      .json({ mensagem: "O campo descrição não pode ser nulo" });
    return;
  }
  if (typeof descricao !== "string" || descricao.length < 10) {
    response.status(400).json({
      mensagem: "A descrição deve ser uma string com no mínimo 10 caracteres",
    });
    return;
  }

  if (!ingredientes) {
    response
      .status(400)
      .json({ mensagem: "O campo ingredientes não pode ser nulo" });
    return;
  }
  if (typeof ingredientes !== "string" || ingredientes.length < 10) {
    response.status(400).json({
      mensagem: "Os ingredientes devem ser uma string com no mínimo 10 caracteres",
    });
    return;
  }

  if (!modoPreparo) {
    response
      .status(400)
      .json({ mensagem: "O campo modoPreparo não pode ser nulo" });
    return;
  }
  if (typeof modoPreparo !== "string" || modoPreparo.length < 10) {
    response.status(400).json({
      mensagem: "O modo de preparo deve ser uma string com no mínimo 10 caracteres",
    });
    return;
  }

  if (tempoPreparo === undefined) {
    response
      .status(400)
      .json({ mensagem: "O campo tempoPreparo não pode ser nulo" });
    return;
  }
  if (!Number.isInteger(tempoPreparo) || tempoPreparo <= 0) {
    response.status(400).json({
      mensagem: "O tempo de preparo deve ser um número inteiro maior que 0",
    });
    return;
  }

  if (porcoes === undefined) {
    response
      .status(400)
      .json({ mensagem: "O campo porções não pode ser nulo" });
    return;
  }
  if (!Number.isInteger(porcoes) || porcoes <= 0) {
    response.status(400).json({
      mensagem: "O número de porções deve ser um número inteiro maior que 0",
    });
    return;
  }

  if (!dificuldade) {
    response
      .status(400)
      .json({ mensagem: "O campo dificuldade não pode ser nulo" });
    return;
  }
  const dificuldadesValidas = ["Fácil", "Média", "Difícil"];
  if (!dificuldadesValidas.includes(dificuldade)) {
    response.status(400).json({
      mensagem: "A dificuldade deve ser 'Fácil', 'Média' ou 'Difícil'",
    });
    return;
  }

  if (chefIds && (!Array.isArray(chefIds) || chefIds.length === 0)) {
    response.status(400).json({
      mensagem: "chefIds deve ser um array não vazio de IDs válidos",
    });
    return;
  }

  try {
    const novaReceita = await receitasModel.create({
      titulo,
      descricao,
      ingredientes,
      modoPreparo,
      tempoPreparo,
      porcoes,
      dificuldade,
    });

    if (chefIds && Array.isArray(chefIds) && chefIds.length > 0) {
      const chefs = await chefModel.findAll({
        where: { id: chefIds },
      });

      if (chefs.length !== chefIds.length) {
        await novaReceita.destroy();
        response.status(400).json({
          mensagem: "Um ou mais chefs não encontrados. Verifique os IDs fornecidos",
        });
        return;
      }

      await novaReceita.addChefs(chefs);
    }

    const receitaComChefs = await receitasModel.findByPk(novaReceita.id, {
      include: [{ model: chefModel, as: "chefs", attributes: ["id"] }],
    });

    response.status(201).json({ mensagem: "Receita criada!", receita: receitaComChefs });
  } catch (error) {
    response.status(500).json({ mensagem: "Erro interno ao criar receita" });
  }
};

export const listarReceitas = async (request, response) => {
  const {
    chef,
    titulo,
    dificuldade,
    tempoPreparoMin,
    tempoPreparoMax,
    porcoesMin,
    porcoesMax,
    q,
    page = 1,
    limit = 10,
  } = request.query;

  const offset = (page - 1) * limit;

  const where = {};

  if (titulo) {
    where.titulo = { [Op.iLike]: `%${titulo}%` };
  }

  if (dificuldade) {
    where.dificuldade = dificuldade;
  }

  if (tempoPreparoMin || tempoPreparoMax) {
    where.tempoPreparo = {};
    if (tempoPreparoMin) {
      where.tempoPreparo[Op.gte] = parseInt(tempoPreparoMin);
    }
    if (tempoPreparoMax) {
      where.tempoPreparo[Op.lte] = parseInt(tempoPreparoMax);
    }
  }

  if (porcoesMin || porcoesMax) {
    where.porcoes = {};
    if (porcoesMin) {
      where.porcoes[Op.gte] = parseInt(porcoesMin);
    }
    if (porcoesMax) {
      where.porcoes[Op.lte] = parseInt(porcoesMax);
    }
  }

  if (q) {
    where[Op.or] = [
      { titulo: { [Op.iLike]: `%${q}%` } },
      { descricao: { [Op.iLike]: `%${q}%` } },
    ];
  }

  const include = [
    {
      model: chefModel,
      as: "chefs",
      attributes: ["id"],
      through: { attributes: [] },
    },
  ];

  if (chef) {
    include[0].where = { id: chef };
  }

  try {
    const { count, rows } = await receitasModel.findAndCountAll({
      where,
      include,
      limit: parseInt(limit),
      offset: parseInt(offset),
    });

    response.status(200).json({
      total: count,
      paginaAtual: parseInt(page),
      limite: parseInt(limit),
      receitas: rows,
    });
  } catch (error) {
    response.status(500).json({ mensagem: "Erro interno ao listar receitas" });
  }
};

export const buscarReceitaPorId = async (request, response) => {
  const { id } = request.params;

  if (!id) {
    response.status(400).json({ mensagem: "Id obrigatório" });
    return;
  }

  try {
    const receita = await receitasModel.findByPk(id, {
      include: [{ model: chefModel, as: "chefs", attributes: ["id"] }],
    });

    if (!receita) {
      response.status(404).json({ mensagem: "Receita não encontrada" });
      return;
    }

    response.status(200).json(receita);
  } catch (error) {
    response.status(500).json({ mensagem: "Erro interno ao buscar receita" });
  }
};

export const atualizarReceita = async (request, response) => {
  const { id } = request.params;

  if (!id) {
    response.status(400).json({ mensagem: "Id obrigatório" });
    return;
  }

  const {
    titulo,
    descricao,
    ingredientes,
    modoPreparo,
    tempoPreparo,
    porcoes,
    dificuldade,
    chefIds,
  } = request.body;

  try {
    const receita = await receitasModel.findByPk(id);

    if (!receita) {
      response.status(404).json({ mensagem: "Receita não encontrada" });
      return;
    }

    if (titulo && (typeof titulo !== "string" || titulo.length < 3 || titulo.length > 100)) {
      response.status(400).json({
        mensagem: "O título deve ser uma string com 3 a 100 caracteres",
      });
      return;
    }

    if (descricao && (typeof descricao !== "string" || descricao.length < 10)) {
      response.status(400).json({
        mensagem: "A descrição deve ser uma string com no mínimo 10 caracteres",
      });
      return;
    }

    if (ingredientes && (typeof ingredientes !== "string" || ingredientes.length < 10)) {
      response.status(400).json({
        mensagem: "Os ingredientes devem ser uma string com no mínimo 10 caracteres",
      });
      return;
    }

    if (modoPreparo && (typeof modoPreparo !== "string" || modoPreparo.length < 10)) {
      response.status(400).json({
        mensagem: "O modo de preparo deve ser uma string com no mínimo 10 caracteres",
      });
      return;
    }

    if (tempoPreparo !== undefined && (!Number.isInteger(tempoPreparo) || tempoPreparo <= 0)) {
      response.status(400).json({
        mensagem: "O tempo de preparo deve ser um número inteiro maior que 0",
      });
      return;
    }

    if (porcoes !== undefined && (!Number.isInteger(porcoes) || porcoes <= 0)) {
      response.status(400).json({
        mensagem: "O número de porções deve ser um número inteiro maior que 0",
      });
      return;
    }

    if (dificuldade && !["Fácil", "Média", "Difícil"].includes(dificuldade)) {
      response.status(400).json({
        mensagem: "A dificuldade deve ser 'Fácil', 'Média' ou 'Difícil'",
      });
      return;
    }

    if (chefIds && (!Array.isArray(chefIds) || chefIds.length === 0)) {
      response.status(400).json({
        mensagem: "chefIds deve ser um array não vazio de IDs válidos",
      });
      return;
    }

    receita.titulo = titulo || receita.titulo;
    receita.descricao = descricao || receita.descricao;
    receita.ingredientes = ingredientes || receita.ingredientes;
    receita.modoPreparo = modoPreparo || receita.modoPreparo;
    receita.tempoPreparo = tempoPreparo || receita.tempoPreparo;
    receita.porcoes = porcoes || receita.porcoes;
    receita.dificuldade = dificuldade || receita.dificuldade;

    if (chefIds && Array.isArray(chefIds)) {
      const chefs = await chefModel.findAll({
        where: { id: chefIds },
      });

      if (chefs.length !== chefIds.length) {
        response.status(400).json({
          mensagem: "Um ou mais chefs não encontrados. Verifique os IDs fornecidos",
        });
        return;
      }

      await receita.setChefs(chefs);
    }

    await receita.save();

    const receitaAtualizada = await receitasModel.findByPk(id, {
      include: [{ model: chefModel, as: "chefs", attributes: ["id"] }],
    });

    response.status(200).json({
      mensagem: `Receita: ${receita.titulo}, suas informações foram atualizadas.`,
      receita: receitaAtualizada,
    });
  } catch (error) {
    response.status(500).json({ mensagem: "Erro interno ao atualizar receita" });
  }
};

export const deletarReceita = async (request, response) => {
  const { id } = request.params;

  if (!id) {
    response.status(400).json({ mensagem: "Id obrigatório" });
    return;
  }

  try {
    const receita = await receitasModel.findByPk(id);

    if (!receita) {
      response.status(404).json({ mensagem: "Receita não encontrada" });
      return;
    }

    await receita.destroy();

    response.status(204).send();
  } catch (error) {
    response.status(500).json({ mensagem: "Erro interno ao deletar receita" });
  }
};
